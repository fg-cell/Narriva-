/**
 * Narriva · Paystack bridge (Cloudflare Worker)
 * ---------------------------------------------------------------------------
 * Keeps the Paystack SECRET key off the phone and is the only place that decides
 * whether a payment unlocks Narriva Plus. The app talks to this worker only:
 *
 *   POST /initialize   { plan: "monthly" | "yearly", email, installId, callbackUrl? }
 *        → { authorizationUrl, reference }              (Paystack hosted checkout page)
 *   GET  /verify?reference=…&installId=…
 *        → { status: "success", plan, reference, amount, currency, paidAt, expiresAt, token }
 *   POST /entitlement  { token, installId }
 *        → { active: true, plan, reference, expiresAt } | { active: false, reason }
 *   POST /webhook      Paystack events (signed with x-paystack-signature)
 *
 * Security model
 *   · Every checkout is recorded in KV and bound to the install that started it.
 *     A reference can unlock Plus on that one install only; replaying it elsewhere fails.
 *   · Successful verification returns a token signed with ENTITLEMENT_SECRET. The app
 *     re-checks it on launch, so editing local storage does not unlock Plus.
 *   · Refunds and disputes arrive through the signed webhook and revoke the entitlement.
 *   · CORS is closed unless ALLOWED_ORIGIN is set; checkout return URLs must be on the
 *     allow-list; optional rate limiting per client IP.
 *
 * Deploy from the project root (needs a free Cloudflare account):
 *   npx wrangler kv namespace create NARRIVA_PAYMENTS     → paste the id into wrangler.paystack.jsonc
 *   npx wrangler deploy --config wrangler.paystack.jsonc
 *   npx wrangler secret put PAYSTACK_SECRET_KEY  --config wrangler.paystack.jsonc
 *   npx wrangler secret put ENTITLEMENT_SECRET   --config wrangler.paystack.jsonc   (long random string)
 *   Paystack dashboard → Settings → API Keys & Webhooks → Webhook URL:
 *     https://narriva-paystack.<subdomain>.workers.dev/webhook
 *
 * Plain vars (wrangler.paystack.jsonc → "vars"):
 *   CURRENCY                 "USD" (default) | "NGN" | "GHS" | "ZAR" | "KES"
 *   PLAN_MONTHLY_KOBO        499   (amount in the currency's smallest unit: 499 = $4.99)
 *   PLAN_YEARLY_KOBO         3999
 *   ALLOWED_ORIGIN           comma-separated web origins allowed to call the worker
 *                            (e.g. "https://narriva.example"). Empty = no browser access;
 *                            the native app does not need CORS.
 *   ALLOWED_CALLBACK_URLS    comma-separated URL prefixes Paystack may redirect to after
 *                            checkout (e.g. "https://narriva.example/"). Anything else is ignored.
 */

const PLANS = {
  monthly: { amount: 499, label: 'Narriva Plus · Monthly', days: 31 },
  yearly: { amount: 3999, label: 'Narriva Plus · Yearly', days: 366 },
};

const DAY_MS = 86400000;
const CHECKOUT_TTL_S = 60 * 60 * 24 * 3; // unpaid checkouts are forgotten after 3 days
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const INSTALL_RE = /^[A-Za-z0-9_-]{16,64}$/;
const REFERENCE_RE = /^[A-Za-z0-9._-]{3,80}$/;
const REVOKE_EVENTS = new Set(['refund.processed', 'charge.dispute.create']);

const list = (value) =>
  String(value || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

const corsHeaders = (env, request) => {
  const origin = request.headers.get('Origin') || '';
  const allowed = list(env.ALLOWED_ORIGIN);
  if (!origin || !allowed.includes(origin)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
};

const amountFor = (env, plan) => {
  const raw = Number(env[`PLAN_${plan.toUpperCase()}_KOBO`] ?? PLANS[plan].amount);
  return Number.isFinite(raw) && raw > 0 ? Math.round(raw) : PLANS[plan].amount;
};

const currencyFor = (env) => (env.CURRENCY || 'USD').toUpperCase();

/** Only allow-listed https return URLs are passed on to Paystack. */
export const safeCallbackUrl = (env, value) => {
  if (typeof value !== 'string' || !value) return undefined;
  let url;
  try {
    url = new URL(value);
  } catch {
    return undefined;
  }
  if (url.protocol !== 'https:') return undefined;
  const href = url.toString();
  return list(env.ALLOWED_CALLBACK_URLS).some((prefix) => href.startsWith(prefix)) ? href : undefined;
};

/* ------------------------------ crypto helpers ------------------------------ */

const enc = new TextEncoder();

const toHex = (buf) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');

const b64url = (bytes) => {
  let bin = '';
  new Uint8Array(bytes).forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const fromB64url = (str) => {
  const bin = atob(str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};

async function hmac(secret, data, hash) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash }, false, ['sign']);
  return crypto.subtle.sign('HMAC', key, enc.encode(data));
}

function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function signEntitlement(secret, claims) {
  const body = b64url(enc.encode(JSON.stringify(claims)));
  const sig = b64url(await hmac(secret, body, 'SHA-256'));
  return `${body}.${sig}`;
}

export async function readEntitlement(secret, token) {
  if (typeof token !== 'string' || token.length > 2048) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expected = b64url(await hmac(secret, body, 'SHA-256'));
  if (!safeEqual(expected, sig)) return null;
  try {
    return JSON.parse(new TextDecoder().decode(fromB64url(body)));
  } catch {
    return null;
  }
}

/* --------------------------------- storage --------------------------------- */

const kvKey = {
  checkout: (ref) => `checkout:${ref}`,
  revoked: (ref) => `revoked:${ref}`,
};

async function readJson(kv, key) {
  const raw = await kv.get(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/* --------------------------------- handler --------------------------------- */

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const cors = corsHeaders(env, request);
    const json = (body, status = 200) =>
      new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...cors },
      });

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    if (url.pathname === '/') {
      return json({ service: 'narriva-paystack', ok: true, currency: currencyFor(env), plans: { monthly: amountFor(env, 'monthly'), yearly: amountFor(env, 'yearly') } });
    }

    const secret = env.PAYSTACK_SECRET_KEY;
    const entitlementSecret = env.ENTITLEMENT_SECRET;
    const kv = env.NARRIVA_PAYMENTS;
    if (!secret || !entitlementSecret || !kv) {
      // Fail closed: never unlock anything when the worker is half-configured.
      return json({ error: 'The payment worker is not fully configured.' }, 503);
    }

    // Webhooks come from Paystack's servers; everything else is rate limited per client.
    if (url.pathname !== '/webhook' && env.RATE_LIMITER) {
      const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
      const { success } = await env.RATE_LIMITER.limit({ key: `${ip}:${url.pathname}` });
      if (!success) return json({ error: 'Too many requests. Please wait a minute and try again.' }, 429);
    }

    const paystack = async (path, init = {}) => {
      const res = await fetch(`https://api.paystack.co${path}`, {
        ...init,
        headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' },
      });
      const data = await res.json().catch(() => null);
      return { ok: res.ok && Boolean(data?.status), data };
    };

    /* ---------- start a checkout ---------- */
    if (url.pathname === '/initialize' && request.method === 'POST') {
      let body = null;
      try {
        body = await request.json();
      } catch {
        return json({ error: 'Invalid JSON body.' }, 400);
      }
      const plan = body?.plan === 'yearly' ? 'yearly' : body?.plan === 'monthly' ? 'monthly' : null;
      if (!plan) return json({ error: 'Unknown plan.' }, 400);

      const email = typeof body?.email === 'string' ? body.email.trim() : '';
      if (!EMAIL_RE.test(email) || email.length > 254) return json({ error: 'Enter a valid email address for your receipt.' }, 400);

      const installId = typeof body?.installId === 'string' ? body.installId : '';
      if (!INSTALL_RE.test(installId)) return json({ error: 'Missing app install id. Update the app and try again.' }, 400);

      const callbackUrl = safeCallbackUrl(env, body?.callbackUrl);
      const random = new Uint8Array(9);
      crypto.getRandomValues(random);
      const reference = `narriva_${plan}_${Date.now()}_${toHex(random)}`;
      const amount = amountFor(env, plan);
      const currency = currencyFor(env);

      const { ok, data } = await paystack('/transaction/initialize', {
        method: 'POST',
        body: JSON.stringify({
          email,
          amount,
          currency,
          reference,
          metadata: { plan, product: 'narriva-plus', planLabel: PLANS[plan].label, installId },
          ...(callbackUrl ? { callback_url: callbackUrl } : {}),
        }),
      });
      if (!ok || !data?.data?.authorization_url) {
        return json({ error: 'Paystack could not start the transaction. Please try again.' }, 502);
      }
      const ref = data.data.reference || reference;
      await kv.put(kvKey.checkout(ref), JSON.stringify({ installId, plan, amount, currency, createdAt: Date.now() }), { expirationTtl: CHECKOUT_TTL_S });
      return json({ authorizationUrl: data.data.authorization_url, reference: ref });
    }

    /* ---------- confirm a payment and issue an entitlement ---------- */
    if (url.pathname === '/verify' && request.method === 'GET') {
      const reference = url.searchParams.get('reference') || '';
      const installId = url.searchParams.get('installId') || '';
      if (!REFERENCE_RE.test(reference)) return json({ error: 'Missing or invalid reference.' }, 400);
      if (!INSTALL_RE.test(installId)) return json({ error: 'Missing app install id.' }, 400);

      const checkout = await readJson(kv, kvKey.checkout(reference));
      if (!checkout) return json({ status: 'unknown', error: 'This payment was not started from this app, or it has expired.' }, 404);
      if (checkout.installId !== installId) return json({ status: 'not_yours', error: 'This payment belongs to another device.' }, 403);
      if (await kv.get(kvKey.revoked(reference))) return json({ status: 'revoked', error: 'This payment was refunded or disputed.' }, 403);

      const { ok, data } = await paystack(`/transaction/verify/${encodeURIComponent(reference)}`);
      const tx = data?.data;
      if (!ok || !tx) return json({ error: 'Could not verify the transaction.' }, 502);
      if (tx.status !== 'success') return json({ status: tx.status || 'failed', error: tx.gateway_response || 'Payment was not successful.' });

      const metaInstall = tx.metadata?.installId;
      if (metaInstall && metaInstall !== installId) return json({ status: 'not_yours', error: 'This payment belongs to another device.' }, 403);

      const plan = checkout.plan === 'yearly' ? 'yearly' : 'monthly';
      if (Number(tx.amount) < amountFor(env, plan) || String(tx.currency || '').toUpperCase() !== currencyFor(env)) {
        return json({ status: 'amount_mismatch', error: 'The amount received did not match the plan price.' });
      }

      const paidAt = Date.parse(tx.paid_at || '') || Date.now();
      const expiresAt = paidAt + PLANS[plan].days * DAY_MS;
      // Keep the record (without the TTL) for as long as the entitlement lasts.
      const ttl = Math.max(60, Math.ceil((expiresAt - Date.now()) / 1000) + 7 * 86400);
      await kv.put(kvKey.checkout(reference), JSON.stringify({ ...checkout, paidAt, expiresAt }), { expirationTtl: ttl });

      const token = await signEntitlement(entitlementSecret, { v: 1, ref: reference, iid: installId, plan, exp: expiresAt });
      return json({ status: 'success', plan, reference, amount: tx.amount, currency: tx.currency, paidAt: tx.paid_at, expiresAt, token });
    }

    /* ---------- re-check an entitlement (app launch) ---------- */
    if (url.pathname === '/entitlement' && request.method === 'POST') {
      let body = null;
      try {
        body = await request.json();
      } catch {
        return json({ error: 'Invalid JSON body.' }, 400);
      }
      const claims = await readEntitlement(entitlementSecret, body?.token);
      if (!claims) return json({ active: false, reason: 'invalid' });
      if (claims.iid !== body?.installId) return json({ active: false, reason: 'not_yours' });
      if (!(Number(claims.exp) > Date.now())) return json({ active: false, reason: 'expired' });
      if (await kv.get(kvKey.revoked(claims.ref))) return json({ active: false, reason: 'revoked' });
      return json({ active: true, plan: claims.plan === 'yearly' ? 'yearly' : 'monthly', reference: claims.ref, expiresAt: claims.exp });
    }

    /* ---------- Paystack webhook: refunds and disputes revoke Plus ---------- */
    if (url.pathname === '/webhook' && request.method === 'POST') {
      const signature = (request.headers.get('x-paystack-signature') || '').toLowerCase();
      const raw = await request.text();
      const expected = toHex(await hmac(secret, raw, 'SHA-512'));
      if (!signature || !safeEqual(expected, signature)) return new Response('Invalid signature.', { status: 401 });

      let event = null;
      try {
        event = JSON.parse(raw);
      } catch {
        return new Response('Invalid JSON.', { status: 400 });
      }
      const ref = event?.data?.transaction_reference || event?.data?.transaction?.reference || event?.data?.reference;
      if (REVOKE_EVENTS.has(event?.event) && typeof ref === 'string' && REFERENCE_RE.test(ref)) {
        await kv.put(kvKey.revoked(ref), JSON.stringify({ event: event.event, at: Date.now() }), { expirationTtl: 60 * 60 * 24 * 400 });
      }
      return new Response(JSON.stringify({ received: true }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }

    return json({ error: 'Not found' }, 404);
  },
};

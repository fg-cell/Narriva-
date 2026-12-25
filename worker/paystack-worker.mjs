/**
 * Narriva · Paystack bridge (Cloudflare Worker)
 * ---------------------------------------------------------------------------
 * Keeps the Paystack SECRET key off the phone. The app talks to this worker only:
 *
 *   POST /initialize  { plan: "monthly" | "yearly", email, callbackUrl }
 *        → { authorizationUrl, reference }        (Paystack hosted checkout page)
 *   GET  /verify?reference=…
 *        → { status: "success", plan, amount, currency, paidAt }
 *
 * Deploy from the project root (needs a free Cloudflare account):
 *   npx wrangler deploy --config wrangler.paystack.jsonc
 *   npx wrangler secret put PAYSTACK_SECRET_KEY --config wrangler.paystack.jsonc
 *   npx wrangler secret put ALLOWED_ORIGIN      --config wrangler.paystack.jsonc   (optional, e.g. https://narriva.example)
 *
 * Optional plain vars (edit wrangler.paystack.jsonc → "vars"):
 *   CURRENCY                 "USD" (default) | "NGN" | "GHS" | "ZAR" | "KES"
 *   PLAN_MONTHLY_KOBO        499   (amount in the currency's smallest unit: 499 = $4.99)
 *   PLAN_YEARLY_KOBO         3999
 */

const PLANS = {
  monthly: { amount: 499, label: 'Narriva Plus · Monthly' },
  yearly: { amount: 3999, label: 'Narriva Plus · Yearly' },
};

const corsHeaders = (env) => ({
  'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
});

const amountFor = (env, plan) => {
  const raw = Number(env[`PLAN_${plan.toUpperCase()}_KOBO`] ?? PLANS[plan].amount);
  return Number.isFinite(raw) && raw > 0 ? Math.round(raw) : PLANS[plan].amount;
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const cors = corsHeaders(env);
    const json = (body, status = 200) =>
      new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...cors },
      });

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    if (url.pathname === '/') {
      return json({ service: 'narriva-paystack', ok: true, currency: (env.CURRENCY || 'USD').toUpperCase(), plans: { monthly: amountFor(env, 'monthly'), yearly: amountFor(env, 'yearly') } });
    }

    const secret = env.PAYSTACK_SECRET_KEY;
    if (!secret) return json({ error: 'PAYSTACK_SECRET_KEY is not set on this worker.' }, 500);

    if (url.pathname === '/initialize' && request.method === 'POST') {
      let body = null;
      try {
        body = await request.json();
      } catch {
        return json({ error: 'Invalid JSON body.' }, 400);
      }
      const plan = body?.plan === 'yearly' ? 'yearly' : body?.plan === 'monthly' ? 'monthly' : null;
      if (!plan) return json({ error: 'Unknown plan.' }, 400);

      const email = typeof body?.email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim()) ? body.email.trim() : 'reader@narriva.app';
      const callbackUrl = typeof body?.callbackUrl === 'string' && /^https?:\/\//.test(body.callbackUrl) ? body.callbackUrl : undefined;
      const reference = `narriva_${plan}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

      const payload = {
        email,
        amount: amountFor(env, plan),
        currency: (env.CURRENCY || 'USD').toUpperCase(),
        reference,
        metadata: { plan, product: 'narriva-plus', planLabel: PLANS[plan].label },
        ...(callbackUrl ? { callback_url: callbackUrl } : {}),
      };

      const res = await fetch('https://api.paystack.co/transaction/initialize', {
        method: 'POST',
        headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.status || !data?.data?.authorization_url) {
        return json({ error: data?.message || 'Paystack could not start the transaction.' }, 502);
      }
      return json({ authorizationUrl: data.data.authorization_url, reference: data.data.reference || reference });
    }

    if (url.pathname === '/verify' && request.method === 'GET') {
      const reference = url.searchParams.get('reference') || '';
      if (!/^[A-Za-z0-9._-]{3,80}$/.test(reference)) return json({ error: 'Missing or invalid reference.' }, 400);

      const res = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
        headers: { Authorization: `Bearer ${secret}` },
      });
      const data = await res.json().catch(() => null);
      const tx = data?.data;
      if (!res.ok || !data?.status || !tx) return json({ error: data?.message || 'Could not verify the transaction.' }, 502);
      if (tx.status !== 'success') return json({ status: tx.status || 'failed', error: tx.gateway_response || 'Payment was not successful.' });

      const plan = tx.metadata?.plan === 'yearly' ? 'yearly' : 'monthly';
      const expected = amountFor(env, plan);
      const wantCurrency = (env.CURRENCY || 'USD').toUpperCase();
      if (Number(tx.amount) < expected || String(tx.currency || '').toUpperCase() !== wantCurrency) {
        return json({ status: 'amount_mismatch', error: 'The amount received did not match the plan price.' });
      }
      return json({ status: 'success', plan, reference: tx.reference, amount: tx.amount, currency: tx.currency, paidAt: tx.paid_at });
    }

    return json({ error: 'Not found' }, 404);
  },
};

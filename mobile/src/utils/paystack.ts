import { Linking, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Paystack checkout, wired through the small Cloudflare Worker in `worker/paystack-worker.mjs`.
 *
 * The app never sees the Paystack secret key: it asks the worker to start a transaction
 * (hosted Paystack checkout page) and later asks the worker to verify the payment.
 * The worker binds each payment to this install and returns a signed entitlement token,
 * which the app re-checks on launch — Plus is never unlocked from local storage alone.
 *
 * Payment modes
 *   · live  — EXPO_PUBLIC_PAYSTACK_FUNCTIONS_URL is set: real Paystack checkout.
 *   · demo  — development builds only (__DEV__) without a worker URL: plans switch on locally.
 *   · off   — release builds without a worker URL: no way to switch Plus on (fails closed).
 *
 * Works in Expo Go — no native module is required (the checkout opens in the phone's browser).
 */

export type PlanKey = 'monthly' | 'yearly';
export type PaymentsMode = 'live' | 'demo' | 'off';

const FUNCTIONS_URL = (process.env.EXPO_PUBLIC_PAYSTACK_FUNCTIONS_URL ?? '').trim().replace(/\/+$/, '');

export const paystackFunctionsUrl = FUNCTIONS_URL;
export const paystackConfigured = Boolean(FUNCTIONS_URL);
export const paymentsMode: PaymentsMode = FUNCTIONS_URL ? 'live' : __DEV__ ? 'demo' : 'off';
/** Local demo plans are only ever honoured in development builds. */
export const demoPlansAllowed = paymentsMode === 'demo';

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/* ---------------- install id: the worker binds each payment to it ---------------- */

const INSTALL_KEY = 'narriva.install.v1';
let installIdCache: string | null = null;

function randomId(): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = new Uint8Array(32);
  const c = (globalThis as { crypto?: { getRandomValues?: (a: Uint8Array) => Uint8Array } }).crypto;
  if (c?.getRandomValues) c.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

export async function getInstallId(): Promise<string> {
  if (installIdCache) return installIdCache;
  try {
    const saved = await AsyncStorage.getItem(INSTALL_KEY);
    if (saved && /^[A-Za-z0-9_-]{16,64}$/.test(saved)) {
      installIdCache = saved;
      return saved;
    }
  } catch {}
  const fresh = randomId();
  installIdCache = fresh;
  try {
    await AsyncStorage.setItem(INSTALL_KEY, fresh);
  } catch {}
  return fresh;
}

/** Reads the expiry inside an entitlement token without trusting it (the worker checks the signature). */
export function entitlementExpiry(token: string | undefined): number {
  if (!token) return 0;
  try {
    const body = token.split('.')[0].replace(/-/g, '+').replace(/_/g, '/');
    const json = JSON.parse(globalThis.atob(body + '==='.slice((body.length + 3) % 4))) as { exp?: number };
    return typeof json.exp === 'number' && Number.isFinite(json.exp) ? json.exp : 0;
  } catch {
    return 0;
  }
}

const PENDING_KEY = 'narriva.paystack.pending.v1';

export type PendingCheckout = { reference: string; plan: PlanKey; startedAt: number };

export async function savePendingCheckout(p: PendingCheckout): Promise<void> {
  try {
    await AsyncStorage.setItem(PENDING_KEY, JSON.stringify(p));
  } catch {}
}

export async function loadPendingCheckout(): Promise<PendingCheckout | null> {
  try {
    const raw = await AsyncStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as PendingCheckout;
    if (!p?.reference) return null;
    // A checkout left hanging for more than a day is stale.
    if (Date.now() - (p.startedAt ?? 0) > 86400000) return null;
    return p;
  } catch {
    return null;
  }
}

export async function clearPendingCheckout(): Promise<void> {
  try {
    await AsyncStorage.removeItem(PENDING_KEY);
  } catch {}
}

/** Ask the worker to create a Paystack transaction. Returns the hosted checkout URL. */
export async function startPaystackCheckout(plan: PlanKey, email: string): Promise<{ ok: true; authorizationUrl: string; reference: string } | { ok: false; error: string }> {
  if (!paystackConfigured) return { ok: false, error: 'Paystack is not configured in this build.' };
  const mail = email.trim();
  if (!EMAIL_RE.test(mail)) return { ok: false, error: 'Enter a valid email address for your receipt.' };
  // Only the web build has a page to come back to; the worker ignores URLs that are not allow-listed.
  const callbackUrl = Platform.OS === 'web' && typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : undefined;
  try {
    const installId = await getInstallId();
    const res = await fetch(`${FUNCTIONS_URL}/initialize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan, email: mail, installId, ...(callbackUrl ? { callbackUrl } : {}) }),
    });
    const data = (await res.json().catch(() => null)) as { authorizationUrl?: string; reference?: string; error?: string } | null;
    if (!res.ok || !data?.authorizationUrl || !data?.reference) {
      return { ok: false, error: data?.error || `Checkout could not start (server said ${res.status}).` };
    }
    return { ok: true, authorizationUrl: data.authorizationUrl, reference: data.reference };
  } catch {
    return { ok: false, error: 'Could not reach the payment server. Check your connection and try again.' };
  }
}

export type VerifiedPayment = { ok: true; plan: PlanKey; token: string; expiresAt: number; amount?: number; currency?: string };

/** Ask the worker to verify a transaction with Paystack. Succeeds only for payments started on this install. */
export async function verifyPaystackPayment(reference: string): Promise<VerifiedPayment | { ok: false; error: string; pending?: boolean }> {
  if (!paystackConfigured) return { ok: false, error: 'Paystack is not configured in this build.' };
  try {
    const installId = await getInstallId();
    const res = await fetch(`${FUNCTIONS_URL}/verify?reference=${encodeURIComponent(reference)}&installId=${encodeURIComponent(installId)}`);
    const data = (await res.json().catch(() => null)) as
      | { status?: string; plan?: string; amount?: number; currency?: string; error?: string; token?: string; expiresAt?: number }
      | null;
    if (res.ok && data?.status === 'success' && typeof data.token === 'string' && data.token) {
      return {
        ok: true,
        plan: data.plan === 'yearly' ? 'yearly' : 'monthly',
        token: data.token,
        expiresAt: typeof data.expiresAt === 'number' ? data.expiresAt : entitlementExpiry(data.token),
        amount: data.amount,
        currency: data.currency,
      };
    }
    return { ok: false, pending: data?.status === 'pending' || data?.status === 'ongoing' || data?.status === 'queued', error: data?.error || 'Paystack has not confirmed this payment yet.' };
  } catch {
    return { ok: false, error: 'Could not reach the payment server to confirm the payment.' };
  }
}

export type EntitlementCheck =
  | { status: 'active'; plan: PlanKey; expiresAt: number }
  | { status: 'inactive'; reason: string }
  | { status: 'unreachable' };

/** Ask the worker whether a stored entitlement is still valid (signature, install, expiry, refunds). */
export async function checkEntitlement(token: string): Promise<EntitlementCheck> {
  if (!paystackConfigured) return { status: 'inactive', reason: 'not_configured' };
  try {
    const installId = await getInstallId();
    const res = await fetch(`${FUNCTIONS_URL}/entitlement`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, installId }),
    });
    if (!res.ok) return { status: 'unreachable' };
    const data = (await res.json().catch(() => null)) as { active?: boolean; plan?: string; expiresAt?: number; reason?: string } | null;
    if (!data) return { status: 'unreachable' };
    if (data.active === true && typeof data.expiresAt === 'number') {
      return { status: 'active', plan: data.plan === 'yearly' ? 'yearly' : 'monthly', expiresAt: data.expiresAt };
    }
    return { status: 'inactive', reason: data.reason || 'invalid' };
  } catch {
    return { status: 'unreachable' };
  }
}

/** Open Paystack's hosted checkout in the phone's browser (or a new tab on web). */
export async function openPaystackCheckout(url: string): Promise<boolean> {
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}

/** On web, Paystack redirects back with ?reference=… or ?trxref=…. Read it once and tidy the URL. */
export function takeWebReturnReference(): string | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  try {
    const u = new URL(window.location.href);
    const ref = u.searchParams.get('reference') || u.searchParams.get('trxref');
    if (!ref) return null;
    u.searchParams.delete('reference');
    u.searchParams.delete('trxref');
    window.history.replaceState({}, '', u.pathname + (u.search ? u.search : '') + u.hash);
    return ref;
  } catch {
    return null;
  }
}

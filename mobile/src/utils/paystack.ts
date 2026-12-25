import { Linking, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Paystack checkout, wired through the small Cloudflare Worker in `worker/paystack-worker.mjs`.
 *
 * The app never sees the Paystack secret key: it asks the worker to start a transaction
 * (hosted Paystack checkout page) and later asks the worker to verify the payment.
 * Without `EXPO_PUBLIC_PAYSTACK_FUNCTIONS_URL` the Plus screen falls back to local demo mode.
 *
 * Works in Expo Go — no native module is required (the checkout opens in the phone's browser).
 */

export type PlanKey = 'monthly' | 'yearly';

const FUNCTIONS_URL = (process.env.EXPO_PUBLIC_PAYSTACK_FUNCTIONS_URL ?? '').trim().replace(/\/+$/, '');

export const paystackFunctionsUrl = FUNCTIONS_URL;
export const paystackConfigured = Boolean(FUNCTIONS_URL);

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
  const callbackUrl = Platform.OS === 'web' && typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : 'https://paystack.com';
  try {
    const res = await fetch(`${FUNCTIONS_URL}/initialize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan, email, callbackUrl }),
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

/** Ask the worker to verify a transaction with Paystack. */
export async function verifyPaystackPayment(reference: string): Promise<{ ok: true; plan: PlanKey; amount?: number; currency?: string } | { ok: false; error: string; pending?: boolean }> {
  if (!paystackConfigured) return { ok: false, error: 'Paystack is not configured in this build.' };
  try {
    const res = await fetch(`${FUNCTIONS_URL}/verify?reference=${encodeURIComponent(reference)}`);
    const data = (await res.json().catch(() => null)) as { status?: string; plan?: string; amount?: number; currency?: string; error?: string } | null;
    if (res.ok && data?.status === 'success') {
      return { ok: true, plan: data.plan === 'yearly' ? 'yearly' : 'monthly', amount: data.amount, currency: data.currency };
    }
    return { ok: false, pending: data?.status === 'pending' || data?.status === 'ongoing' || data?.status === 'queued', error: data?.error || 'Paystack has not confirmed this payment yet.' };
  } catch {
    return { ok: false, error: 'Could not reach the payment server to confirm the payment.' };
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

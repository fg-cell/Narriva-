// Tests for the Paystack bridge worker. Zero dependencies — run with:
//   node --test worker/paystack-worker.test.mjs
// Paystack's API is mocked by replacing globalThis.fetch; no real keys or network calls are used.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from './paystack-worker.mjs';

const BASE = 'https://narriva-paystack.test';
const SECRET = 'fake-secret-for-tests-only';

const env = (over = {}) => ({ PAYSTACK_SECRET_KEY: SECRET, CURRENCY: 'USD', ...over });

const jsonResponse = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** Replace fetch with a fake Paystack, record every call, restore after the test. */
function mockFetch(t, responder) {
  const calls = [];
  const original = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    const call = { url: String(url), init, headers: init.headers ?? {}, body: null };
    if (typeof init.body === 'string') {
      try { call.body = JSON.parse(init.body); } catch { call.body = init.body; }
    }
    calls.push(call);
    return responder(call);
  };
  t.after(() => { globalThis.fetch = original; });
  return calls;
}

const post = (path, body, headers = {}) =>
  new Request(BASE + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) });

const get = (path) => new Request(BASE + path, { method: 'GET' });

test('GET / reports service, currency and plan prices', async () => {
  const res = await worker.fetch(get('/'), env());
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.service, 'narriva-paystack');
  assert.equal(data.ok, true);
  assert.equal(data.currency, 'USD');
  assert.deepEqual(data.plans, { monthly: 499, yearly: 3999 });
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), '*');
  assert.equal(res.headers.get('Cache-Control'), 'no-store');
});

test('OPTIONS preflight returns 204 with CORS headers', async () => {
  const res = await worker.fetch(new Request(BASE + '/initialize', { method: 'OPTIONS' }), env({ ALLOWED_ORIGIN: 'https://narriva.example' }));
  assert.equal(res.status, 204);
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), 'https://narriva.example');
  assert.equal(res.headers.get('Access-Control-Allow-Methods'), 'GET,POST,OPTIONS');
});

test('missing PAYSTACK_SECRET_KEY returns 500 and never touches Paystack', async (t) => {
  const calls = mockFetch(t, () => jsonResponse({}));
  const res = await worker.fetch(post('/initialize', { plan: 'monthly' }), { CURRENCY: 'USD' });
  assert.equal(res.status, 500);
  assert.match((await res.json()).error, /PAYSTACK_SECRET_KEY/);
  assert.equal(calls.length, 0);
});

test('POST /initialize creates a monthly Paystack transaction', async (t) => {
  const calls = mockFetch(t, () => jsonResponse({
    status: true,
    data: { authorization_url: 'https://checkout.paystack.com/abc123', reference: 'ref-monthly-1' },
  }));

  const res = await worker.fetch(post('/initialize', { plan: 'monthly', email: 'reader@example.com', callbackUrl: 'https://narriva.example/plus' }), env());
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { authorizationUrl: 'https://checkout.paystack.com/abc123', reference: 'ref-monthly-1' });

  assert.equal(calls.length, 1);
  const call = calls[0];
  assert.equal(call.url, 'https://api.paystack.co/transaction/initialize');
  assert.equal(call.init.method, 'POST');
  assert.equal(call.headers.Authorization, 'Bearer ' + SECRET);
  assert.equal(call.headers['Content-Type'], 'application/json');
  assert.equal(call.body.email, 'reader@example.com');
  assert.equal(call.body.amount, 499);
  assert.equal(call.body.currency, 'USD');
  assert.equal(call.body.callback_url, 'https://narriva.example/plus');
  assert.equal(call.body.metadata.plan, 'monthly');
  assert.equal(call.body.metadata.product, 'narriva-plus');
  assert.match(call.body.reference, /^narriva_monthly_\d+_[a-z0-9]+$/);
});

test('POST /initialize charges the yearly price for the yearly plan', async (t) => {
  const calls = mockFetch(t, () => jsonResponse({ status: true, data: { authorization_url: 'https://checkout.paystack.com/y', reference: null } }));
  const res = await worker.fetch(post('/initialize', { plan: 'yearly', email: 'reader@example.com' }), env());
  assert.equal(res.status, 200);
  const data = await res.json();
  // When Paystack omits a reference, the worker's generated reference is returned.
  assert.match(data.reference, /^narriva_yearly_\d+_[a-z0-9]+$/);
  assert.equal(calls[0].body.amount, 3999);
  assert.equal(calls[0].body.metadata.plan, 'yearly');
  assert.equal('callback_url' in calls[0].body, false);
});

test('worker env vars override plan prices and currency', async (t) => {
  const calls = mockFetch(t, () => jsonResponse({ status: true, data: { authorization_url: 'https://checkout.paystack.com/ngn', reference: 'r1' } }));
  const res = await worker.fetch(
    post('/initialize', { plan: 'monthly', email: 'reader@example.com' }),
    env({ CURRENCY: 'ngn', PLAN_MONTHLY_KOBO: '150000', PLAN_YEARLY_KOBO: 'not-a-number' }),
  );
  assert.equal(res.status, 200);
  assert.equal(calls[0].body.amount, 150000);
  assert.equal(calls[0].body.currency, 'NGN');

  // A non-numeric price falls back to the default instead of sending NaN.
  await worker.fetch(post('/initialize', { plan: 'yearly', email: 'reader@example.com' }), env({ PLAN_YEARLY_KOBO: 'not-a-number' }));
  assert.equal(calls[1].body.amount, 3999);
});

test('POST /initialize rejects bad plans and bad JSON', async (t) => {
  const calls = mockFetch(t, () => jsonResponse({}));
  for (const plan of ['weekly', '', null, 42]) {
    const res = await worker.fetch(post('/initialize', { plan, email: 'reader@example.com' }), env());
    assert.equal(res.status, 400, 'plan ' + String(plan));
    assert.equal((await res.json()).error, 'Unknown plan.');
  }
  const badJson = await worker.fetch(post('/initialize', '{not json'), env());
  assert.equal(badJson.status, 400);
  assert.equal(calls.length, 0);
});

test('POST /initialize falls back to a default email when the email is invalid', async (t) => {
  const calls = mockFetch(t, () => jsonResponse({ status: true, data: { authorization_url: 'https://checkout.paystack.com/x', reference: 'r' } }));
  await worker.fetch(post('/initialize', { plan: 'monthly', email: 'not-an-email' }), env());
  await worker.fetch(post('/initialize', { plan: 'monthly' }), env());
  assert.equal(calls[0].body.email, 'reader@narriva.app');
  assert.equal(calls[1].body.email, 'reader@narriva.app');
});

test('POST /initialize ignores non-http callback URLs', async (t) => {
  const calls = mockFetch(t, () => jsonResponse({ status: true, data: { authorization_url: 'https://checkout.paystack.com/x', reference: 'r' } }));
  await worker.fetch(post('/initialize', { plan: 'monthly', email: 'reader@example.com', callbackUrl: 'javascript:alert(1)' }), env());
  assert.equal('callback_url' in calls[0].body, false);
});

test('POST /initialize turns Paystack failures into 502 with the upstream message', async (t) => {
  mockFetch(t, () => jsonResponse({ status: false, message: 'Invalid key' }, 401));
  const res = await worker.fetch(post('/initialize', { plan: 'monthly', email: 'reader@example.com' }), env());
  assert.equal(res.status, 502);
  assert.equal((await res.json()).error, 'Invalid key');
});

test('GET /verify confirms a successful payment with the matching plan, amount and currency', async (t) => {
  const calls = mockFetch(t, () => jsonResponse({
    status: true,
    data: { status: 'success', reference: 'ref-1', amount: 499, currency: 'USD', paid_at: '2026-12-29T10:00:00.000Z', metadata: { plan: 'monthly' } },
  }));
  const res = await worker.fetch(get('/verify?reference=ref-1'), env());
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.deepEqual(data, { status: 'success', plan: 'monthly', reference: 'ref-1', amount: 499, currency: 'USD', paidAt: '2026-12-29T10:00:00.000Z' });
  assert.equal(calls[0].url, 'https://api.paystack.co/transaction/verify/ref-1');
  assert.equal(calls[0].headers.Authorization, 'Bearer ' + SECRET);
});

test('GET /verify maps a yearly metadata plan to yearly', async (t) => {
  mockFetch(t, () => jsonResponse({ status: true, data: { status: 'success', reference: 'ref-y', amount: 3999, currency: 'USD', metadata: { plan: 'yearly' } } }));
  const data = await (await worker.fetch(get('/verify?reference=ref-y'), env())).json();
  assert.equal(data.status, 'success');
  assert.equal(data.plan, 'yearly');
});

test('GET /verify reports unpaid payments without granting a plan', async (t) => {
  mockFetch(t, () => jsonResponse({ status: true, data: { status: 'failed', reference: 'ref-f', metadata: { plan: 'monthly' } } }));
  const res = await worker.fetch(get('/verify?reference=ref-failed'), env());
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.status, 'failed');
  assert.equal('plan' in data, false);
  assert.equal(data.error, 'Payment was not successful.');
});

test('GET /verify rejects an underpaid transaction', async (t) => {
  mockFetch(t, () => jsonResponse({ status: true, data: { status: 'success', reference: 'ref-low', amount: 100, currency: 'USD', metadata: { plan: 'monthly' } } }));
  const data = await (await worker.fetch(get('/verify?reference=ref-low'), env())).json();
  assert.equal(data.status, 'amount_mismatch');
  assert.equal('plan' in data, false);
});

test('GET /verify rejects the wrong currency', async (t) => {
  mockFetch(t, () => jsonResponse({ status: true, data: { status: 'success', reference: 'ref-ngn', amount: 4999, currency: 'NGN', metadata: { plan: 'monthly' } } }));
  const data = await (await worker.fetch(get('/verify?reference=ref-ngn'), env())).json();
  assert.equal(data.status, 'amount_mismatch');
});

test('GET /verify uses the configured plan price when worker env overrides it', async (t) => {
  mockFetch(t, () => jsonResponse({ status: true, data: { status: 'success', reference: 'ref-ngn', amount: 150000, currency: 'NGN', metadata: { plan: 'monthly' } } }));
  const ok = await (await worker.fetch(get('/verify?reference=ref-ngn'), env({ CURRENCY: 'NGN', PLAN_MONTHLY_KOBO: '150000' }))).json();
  assert.equal(ok.status, 'success');
  assert.equal(ok.plan, 'monthly');

  const low = await (await worker.fetch(get('/verify?reference=ref-ngn'), env({ CURRENCY: 'NGN', PLAN_MONTHLY_KOBO: '200000' }))).json();
  assert.equal(low.status, 'amount_mismatch');
});

test('GET /verify rejects missing or malformed references before calling Paystack', async (t) => {
  const calls = mockFetch(t, () => jsonResponse({}));
  for (const q of ['', '?reference=', '?reference=ab', '?reference=' + encodeURIComponent('bad ref/../x'), '?reference=' + 'a'.repeat(81)]) {
    const res = await worker.fetch(get('/verify' + q), env());
    assert.equal(res.status, 400, 'query ' + q);
    assert.equal((await res.json()).error, 'Missing or invalid reference.');
  }
  assert.equal(calls.length, 0);
});

test('GET /verify turns Paystack errors into 502', async (t) => {
  mockFetch(t, () => jsonResponse({ status: false, message: 'Transaction reference not found' }, 400));
  const res = await worker.fetch(get('/verify?reference=ref-missing'), env());
  assert.equal(res.status, 502);
  assert.equal((await res.json()).error, 'Transaction reference not found');
});

test('unknown routes return 404', async () => {
  const res = await worker.fetch(get('/nope'), env());
  assert.equal(res.status, 404);
  assert.equal((await res.json()).error, 'Not found');
});

test('the secret key never appears in any response body', async (t) => {
  mockFetch(t, (call) => {
    if (call.url.endsWith('/initialize')) return jsonResponse({ status: true, data: { authorization_url: 'https://checkout.paystack.com/x', reference: 'r' } });
    return jsonResponse({ status: true, data: { status: 'success', reference: 'r', amount: 499, currency: 'USD', metadata: { plan: 'monthly' } } });
  });
  const responses = await Promise.all([
    worker.fetch(get('/'), env()),
    worker.fetch(post('/initialize', { plan: 'monthly', email: 'reader@example.com' }), env()),
    worker.fetch(get('/verify?reference=r'), env()),
    worker.fetch(get('/nope'), env()),
  ]);
  for (const res of responses) {
    const text = await res.text();
    assert.equal(text.includes(SECRET), false, 'secret leaked in response');
  }
});

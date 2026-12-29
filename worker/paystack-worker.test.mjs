// Run with: node --test worker/
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import worker, { safeCallbackUrl, signEntitlement } from './paystack-worker.mjs';

const SECRET = 'sk_test_dummy';
const ENT = 'entitlement-secret-for-tests';
const INSTALL = 'install_abcdefghijklmnop';
const OTHER = 'install_zzzzzzzzzzzzzzzz';

class MemoryKV {
  constructor() {
    this.map = new Map();
  }
  async get(k) {
    return this.map.has(k) ? this.map.get(k) : null;
  }
  async put(k, v) {
    this.map.set(k, v);
  }
}

let env;
let paystackTx;

beforeEach(() => {
  env = { PAYSTACK_SECRET_KEY: SECRET, ENTITLEMENT_SECRET: ENT, NARRIVA_PAYMENTS: new MemoryKV(), CURRENCY: 'USD' };
  paystackTx = null;
  globalThis.fetch = async (url, init = {}) => {
    if (String(url).endsWith('/transaction/initialize')) {
      const body = JSON.parse(init.body);
      paystackTx = { reference: body.reference, metadata: body.metadata, amount: body.amount, currency: body.currency, status: 'success', paid_at: new Date().toISOString() };
      return new Response(JSON.stringify({ status: true, data: { authorization_url: 'https://checkout.paystack.com/x', reference: body.reference } }));
    }
    if (String(url).includes('/transaction/verify/')) {
      return new Response(JSON.stringify({ status: true, data: paystackTx }));
    }
    throw new Error(`unexpected fetch ${url}`);
  };
});

const call = (path, init = {}) => worker.fetch(new Request(`https://w.test${path}`, init), env);
const post = (path, body, headers = {}) => call(path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });

async function checkout(installId = INSTALL) {
  const res = await post('/initialize', { plan: 'monthly', email: 'reader@example.com', installId });
  assert.equal(res.status, 200);
  return (await res.json()).reference;
}

test('refuses to run when secrets or KV are missing', async () => {
  delete env.ENTITLEMENT_SECRET;
  const res = await post('/initialize', { plan: 'monthly', email: 'a@b.co', installId: INSTALL });
  assert.equal(res.status, 503);
});

test('requires a real email and an install id', async () => {
  assert.equal((await post('/initialize', { plan: 'monthly', email: '', installId: INSTALL })).status, 400);
  assert.equal((await post('/initialize', { plan: 'monthly', email: 'a@b.co' })).status, 400);
});

test('a paid reference unlocks only the install that started it', async () => {
  const ref = await checkout();
  const mine = await call(`/verify?reference=${ref}&installId=${INSTALL}`);
  const data = await mine.json();
  assert.equal(data.status, 'success');
  assert.ok(data.token);

  const theirs = await call(`/verify?reference=${ref}&installId=${OTHER}`);
  assert.equal(theirs.status, 403);
});

test('references not created by this worker are rejected', async () => {
  paystackTx = { reference: 'someone_elses_ref', status: 'success', amount: 499, currency: 'USD', metadata: {} };
  const res = await call(`/verify?reference=someone_elses_ref&installId=${INSTALL}`);
  assert.equal(res.status, 404);
});

test('entitlement tokens are checked for signature, install, expiry and revocation', async () => {
  const ref = await checkout();
  const { token } = await (await call(`/verify?reference=${ref}&installId=${INSTALL}`)).json();

  assert.equal((await (await post('/entitlement', { token, installId: INSTALL })).json()).active, true);
  assert.equal((await (await post('/entitlement', { token, installId: OTHER })).json()).active, false);
  assert.equal((await (await post('/entitlement', { token: token.slice(0, -2) + 'xx', installId: INSTALL })).json()).active, false);

  const expired = await signEntitlement(ENT, { v: 1, ref, iid: INSTALL, plan: 'monthly', exp: Date.now() - 1 });
  assert.equal((await (await post('/entitlement', { token: expired, installId: INSTALL })).json()).reason, 'expired');

  // A signed refund webhook revokes it.
  const raw = JSON.stringify({ event: 'refund.processed', data: { transaction_reference: ref } });
  const sig = createHmac('sha512', SECRET).update(raw).digest('hex');
  const hook = await call('/webhook', { method: 'POST', headers: { 'x-paystack-signature': sig }, body: raw });
  assert.equal(hook.status, 200);
  assert.equal((await (await post('/entitlement', { token, installId: INSTALL })).json()).reason, 'revoked');
});

test('webhooks with a bad signature are rejected', async () => {
  const raw = JSON.stringify({ event: 'refund.processed', data: { transaction_reference: 'x' } });
  const res = await call('/webhook', { method: 'POST', headers: { 'x-paystack-signature': 'deadbeef' }, body: raw });
  assert.equal(res.status, 401);
});

test('CORS is closed unless the origin is allow-listed', async () => {
  const closed = await call('/', { headers: { Origin: 'https://evil.example' } });
  assert.equal(closed.headers.get('Access-Control-Allow-Origin'), null);
  env.ALLOWED_ORIGIN = 'https://narriva.example';
  const open = await call('/', { headers: { Origin: 'https://narriva.example' } });
  assert.equal(open.headers.get('Access-Control-Allow-Origin'), 'https://narriva.example');
});

test('only allow-listed https callback URLs are passed to Paystack', () => {
  env.ALLOWED_CALLBACK_URLS = 'https://narriva.example/';
  assert.equal(safeCallbackUrl(env, 'https://narriva.example/plus'), 'https://narriva.example/plus');
  assert.equal(safeCallbackUrl(env, 'https://evil.example/'), undefined);
  assert.equal(safeCallbackUrl(env, 'http://narriva.example/'), undefined);
  assert.equal(safeCallbackUrl(env, 'https://narriva.example.evil.com/'), undefined);
});

test('rate limiter blocks excess requests', async () => {
  env.RATE_LIMITER = { limit: async () => ({ success: false }) };
  const res = await post('/initialize', { plan: 'monthly', email: 'a@b.co', installId: INSTALL });
  assert.equal(res.status, 429);
});

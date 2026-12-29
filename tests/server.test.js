'use strict';

const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

const { buildConfig } = require('../server/config');
const { createApp, validateCustomer } = require('../server/app');
const { OrderStore } = require('../server/store');
const { verifyPaymentSignature, verifyWebhookSignature } = require('../server/payments');

const silent = { info() {}, warn() {}, error() {} };
const hmac = (secret, msg) => crypto.createHmac('sha256', secret).update(msg).digest('hex');
const customer = { name: 'Rahul Sharma', email: 'rahul@example.com', phone: '98765 43210', acceptTerms: true };

async function startApp({ env, razorpay }) {
  const config = buildConfig({ env });
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pfx-test-'));
  const store = new OrderStore(dataDir);
  const server = http.createServer(createApp({ getConfig: () => config, store, razorpay, log: silent }));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const request = async (method, url, body, headers = {}) => {
    const res = await fetch(base + url, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json', ...headers } : headers,
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { /* html */ }
    return { status: res.status, json, text, headers: res.headers };
  };
  return { config, store, request, close: () => new Promise((r) => server.close(r)), dataDir };
}

describe('signatures', () => {
  test('checkout signature: valid, tampered and missing', () => {
    const keySecret = 'test_secret';
    const signature = hmac(keySecret, 'order_ABC123|pay_XYZ789');
    assert.equal(verifyPaymentSignature({ orderId: 'order_ABC123', paymentId: 'pay_XYZ789', signature, keySecret }), true);
    assert.equal(verifyPaymentSignature({ orderId: 'order_ABC123', paymentId: 'pay_OTHER1', signature, keySecret }), false);
    assert.equal(verifyPaymentSignature({ orderId: 'order_ABC123', paymentId: 'pay_XYZ789', signature: 'abc', keySecret }), false);
    assert.equal(verifyPaymentSignature({ orderId: 'order_ABC123', paymentId: 'pay_XYZ789', signature, keySecret: '' }), false);
  });

  test('webhook signature is computed over the raw body', () => {
    const raw = '{"event":"payment.captured"}';
    const signature = hmac('whsec', raw);
    assert.equal(verifyWebhookSignature({ rawBody: raw, signature, webhookSecret: 'whsec' }), true);
    assert.equal(verifyWebhookSignature({ rawBody: raw.replace('captured', 'failed'), signature, webhookSecret: 'whsec' }), false);
  });
});

describe('customer validation', () => {
  test('normalises Indian mobile numbers', () => {
    assert.deepEqual(validateCustomer({ ...customer, email: ' Rahul@Example.com ' }), { name: 'Rahul Sharma', email: 'rahul@example.com', phone: '+919876543210' });
    assert.equal(validateCustomer({ ...customer, phone: '+91 98765-43210' }).phone, '+919876543210');
    assert.equal(validateCustomer({ ...customer, phone: '09876543210' }).phone, '+919876543210');
  });

  test('rejects bad input with per-field messages', () => {
    assert.throws(() => validateCustomer({ name: 'R', email: 'nope', phone: '12345', acceptTerms: false }), (err) => {
      assert.equal(err.status, 422);
      assert.deepEqual(Object.keys(err.extra.fields).sort(), ['acceptTerms', 'email', 'name', 'phone']);
      return true;
    });
    assert.throws(() => validateCustomer({ ...customer, name: '<script>' }), /highlighted/);
  });
});

describe('demo mode (no Razorpay keys)', () => {
  let app;
  before(async () => { app = await startApp({ env: { NODE_ENV: 'test', COURSE_ACCESS_URL: 'https://example.com/private' } }); });
  after(async () => { await app.close(); });

  test('renders every page without leftover template tags', async () => {
    for (const route of ['/', '/thank-you', '/contact', '/terms', '/privacy', '/refund-policy', '/shipping-policy', '/disclaimer']) {
      const res = await app.request('GET', route);
      assert.equal(res.status, 200, route);
      assert.doesNotMatch(res.text, /\{\{/, `${route} has unrendered tokens`);
    }
    const home = await app.request('GET', '/');
    assert.match(home.text, /Master Forex with Prawtap/);
    assert.match(home.text, /₹4,999/);
    assert.match(home.headers.get('content-security-policy'), /checkout\.razorpay\.com/);
    assert.equal((await app.request('GET', '/missing-page')).status, 404);
  });

  test('blocks path traversal and dotfiles', async () => {
    for (const url of ['/../package.json', '/%2e%2e/server/app.js', '/.env', '/css/%2e%2e/%2e%2e/site.config.js']) {
      assert.equal((await app.request('GET', url)).status, 404, url);
    }
  });

  test('requires JSON and validates fields', async () => {
    const wrongType = await app.request('POST', '/api/orders', 'name=x', { 'Content-Type': 'application/x-www-form-urlencoded' });
    assert.equal(wrongType.status, 415);
    const invalid = await app.request('POST', '/api/orders', { name: '', email: '', phone: '', acceptTerms: false });
    assert.equal(invalid.status, 422);
    assert.ok(invalid.json.fields.email);
  });

  test('simulated purchase never reveals the private course link', async () => {
    const order = await app.request('POST', '/api/orders', { ...customer, amount: 1 });
    assert.equal(order.status, 200);
    assert.equal(order.json.mode, 'demo');
    assert.equal(order.json.amount, 499900, 'price comes from site.config.js, not the browser');
    const paid = await app.request('POST', '/api/payments/verify', { demo: true, orderId: order.json.orderId });
    assert.equal(paid.status, 200);
    assert.match(paid.json.redirect, /^\/thank-you\?order=order_demo/);
    const status = await app.request('GET', `/api/orders/${order.json.orderId}`);
    assert.equal(status.json.status, 'paid');
    assert.equal(status.json.demo, true);
    assert.equal(status.json.accessUrl, null);
    assert.equal(status.json.firstName, 'Rahul');
  });
});

describe('Razorpay mode (mocked API)', () => {
  const keySecret = 'live_like_secret';
  const webhookSecret = 'hook_secret';
  const payments = new Map();
  const captured = [];
  let counter = 0;
  const razorpay = {
    async createOrder(params) {
      counter += 1;
      return { id: `order_TEST${String(counter).padStart(8, '0')}`, amount: params.amount, currency: params.currency, notes: params.notes };
    },
    async fetchPayment(id) {
      if (!payments.has(id)) throw new Error('not found');
      return { ...payments.get(id) };
    },
    async capturePayment(id) {
      captured.push(id);
      const p = { ...payments.get(id), status: 'captured' };
      payments.set(id, p);
      return p;
    },
  };
  let app;
  before(async () => {
    app = await startApp({
      env: { NODE_ENV: 'test', RAZORPAY_KEY_ID: 'rzp_test_key123', RAZORPAY_KEY_SECRET: keySecret, RAZORPAY_WEBHOOK_SECRET: webhookSecret, COURSE_ACCESS_URL: 'https://example.com/private' },
      razorpay,
    });
  });
  after(async () => { await app.close(); });

  const newOrder = async () => (await app.request('POST', '/api/orders', customer)).json;

  test('creates a server-side order with the configured price', async () => {
    const order = await newOrder();
    assert.equal(order.mode, 'test');
    assert.equal(order.keyId, 'rzp_test_key123');
    assert.equal(order.amount, 499900);
    assert.deepEqual(order.prefill, { name: 'Rahul Sharma', email: 'rahul@example.com', contact: '+919876543210' });
  });

  test('rejects a forged signature', async () => {
    const order = await newOrder();
    payments.set('pay_FORGED0001', { id: 'pay_FORGED0001', order_id: order.orderId, amount: 499900, currency: 'INR', status: 'captured' });
    const res = await app.request('POST', '/api/payments/verify', { razorpay_order_id: order.orderId, razorpay_payment_id: 'pay_FORGED0001', razorpay_signature: hmac('wrong', `${order.orderId}|pay_FORGED0001`) });
    assert.equal(res.status, 400);
    assert.equal(app.store.get(order.orderId).status, 'created');
  });

  test('rejects demo verification when real payments are enabled', async () => {
    const order = await newOrder();
    const res = await app.request('POST', '/api/payments/verify', { demo: true, orderId: order.orderId });
    assert.equal(res.status, 400);
  });

  test('verifies, captures an authorised payment and unlocks access', async () => {
    const order = await newOrder();
    payments.set('pay_GOOD000001', { id: 'pay_GOOD000001', order_id: order.orderId, amount: 499900, currency: 'INR', status: 'authorized', method: 'upi' });
    const res = await app.request('POST', '/api/payments/verify', { razorpay_order_id: order.orderId, razorpay_payment_id: 'pay_GOOD000001', razorpay_signature: hmac(keySecret, `${order.orderId}|pay_GOOD000001`) });
    assert.equal(res.status, 200);
    assert.ok(captured.includes('pay_GOOD000001'));
    const status = await app.request('GET', `/api/orders/${order.orderId}`);
    assert.equal(status.json.status, 'paid');
    assert.equal(status.json.accessUrl, 'https://example.com/private');
  });

  test('rejects a payment whose amount differs from the order', async () => {
    const order = await newOrder();
    payments.set('pay_CHEAP00001', { id: 'pay_CHEAP00001', order_id: order.orderId, amount: 100, currency: 'INR', status: 'captured' });
    const res = await app.request('POST', '/api/payments/verify', { razorpay_order_id: order.orderId, razorpay_payment_id: 'pay_CHEAP00001', razorpay_signature: hmac(keySecret, `${order.orderId}|pay_CHEAP00001`) });
    assert.equal(res.status, 400);
    assert.notEqual(app.store.get(order.orderId).status, 'paid');
  });

  test('webhook confirms payments when the buyer closes the tab', async () => {
    const order = await newOrder();
    const body = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_HOOK000001', order_id: order.orderId, amount: 499900, currency: 'INR', status: 'captured', email: 'rahul@example.com' } } } });
    const bad = await app.request('POST', '/api/webhooks/razorpay', body, { 'X-Razorpay-Signature': hmac('nope', body) });
    assert.equal(bad.status, 400);
    const good = await app.request('POST', '/api/webhooks/razorpay', body, { 'X-Razorpay-Signature': hmac(webhookSecret, body) });
    assert.equal(good.status, 200);
    assert.equal(app.store.get(order.orderId).status, 'paid');
    assert.equal(app.store.get(order.orderId).confirmedBy, 'webhook');
  });

  test('saves orders to disk', async () => {
    await app.store.writeChain;
    const saved = JSON.parse(fs.readFileSync(path.join(app.dataDir, 'orders.json'), 'utf8'));
    assert.ok(Object.values(saved).some((o) => o.status === 'paid'));
  });
});

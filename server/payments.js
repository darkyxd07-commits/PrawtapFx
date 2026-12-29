'use strict';

const crypto = require('node:crypto');

const RAZORPAY_API = 'https://api.razorpay.com/v1';

function hmacSha256Hex(secret, message) {
  return crypto.createHmac('sha256', secret).update(message).digest('hex');
}

function timingSafeEqualStr(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

/** Checkout signature: HMAC-SHA256("<order_id>|<payment_id>", key_secret). */
function verifyPaymentSignature({ orderId, paymentId, signature, keySecret }) {
  if (!orderId || !paymentId || !signature || !keySecret) return false;
  return timingSafeEqualStr(hmacSha256Hex(keySecret, `${orderId}|${paymentId}`), signature);
}

/** Webhook signature: HMAC-SHA256(raw request body, webhook secret). */
function verifyWebhookSignature({ rawBody, signature, webhookSecret }) {
  if (!rawBody || !signature || !webhookSecret) return false;
  return timingSafeEqualStr(hmacSha256Hex(webhookSecret, rawBody), signature);
}

class RazorpayError extends Error {
  constructor(message, { status, code } = {}) {
    super(message);
    this.name = 'RazorpayError';
    this.status = status;
    this.code = code;
  }
}

/** Minimal Razorpay REST client (Orders + Payments) using the built-in fetch. */
function createRazorpayClient({ keyId, keySecret, fetchImpl = globalThis.fetch, baseUrl = RAZORPAY_API, timeoutMs = 15000 }) {
  const authorization = 'Basic ' + Buffer.from(`${keyId}:${keySecret}`).toString('base64');

  async function call(method, path, body) {
    let response;
    try {
      response = await fetchImpl(baseUrl + path, {
        method,
        headers: { Authorization: authorization, 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      throw new RazorpayError(`Could not reach Razorpay: ${err.message}`, { status: 0, code: 'NETWORK_ERROR' });
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new RazorpayError(data?.error?.description || `Razorpay API error (${response.status})`, {
        status: response.status,
        code: data?.error?.code,
      });
    }
    return data;
  }

  return {
    createOrder: (params) => call('POST', '/orders', params),
    fetchPayment: (paymentId) => call('GET', `/payments/${encodeURIComponent(paymentId)}`),
    capturePayment: (paymentId, amount, currency) =>
      call('POST', `/payments/${encodeURIComponent(paymentId)}/capture`, { amount, currency }),
  };
}

/**
 * Makes sure a payment is captured (money settled to you).
 * Accounts with automatic capture return "captured" immediately; otherwise we capture it here.
 * Returns the latest payment entity.
 */
async function ensureCaptured(client, payment) {
  if (payment.status !== 'authorized') return payment;
  try {
    return await client.capturePayment(payment.id, payment.amount, payment.currency);
  } catch (err) {
    // Razorpay may auto-capture between our fetch and capture call.
    if (/already been captured/i.test(err.message)) return client.fetchPayment(payment.id);
    throw err;
  }
}

module.exports = {
  createRazorpayClient,
  ensureCaptured,
  hmacSha256Hex,
  verifyPaymentSignature,
  verifyWebhookSignature,
  RazorpayError,
};

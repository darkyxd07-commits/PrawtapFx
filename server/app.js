'use strict';

const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const { securityHeaders, clientIp, isSecureRequest, createRateLimiter } = require('./security');
const { verifyPaymentSignature, verifyWebhookSignature, ensureCaptured } = require('./payments');
const { createRenderer } = require('./render');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.mp4': 'video/mp4',
  '.pdf': 'application/pdf',
};
const COMPRESSIBLE = /^(text\/|application\/(json|xml|manifest\+json)|image\/svg\+xml)/;

class HttpError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

/* ---------- small response helpers ---------- */

function sendJson(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(payload);
}

/** Sends a body with gzip when the client supports it. `gzipped` lets callers pass a pre-compressed copy. */
function sendBody(req, res, status, type, body, cacheControl, { etag, gzipped } = {}) {
  let buf = Buffer.isBuffer(body) ? body : Buffer.from(body);
  const headers = { 'Content-Type': type, 'Cache-Control': cacheControl, Vary: 'Accept-Encoding' };
  if (etag) headers.ETag = etag;
  if (COMPRESSIBLE.test(type) && buf.length > 1024 && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
    buf = gzipped || zlib.gzipSync(buf);
    headers['Content-Encoding'] = 'gzip';
  }
  headers['Content-Length'] = buf.length;
  res.writeHead(status, headers);
  res.end(req.method === 'HEAD' ? undefined : buf);
}

function redirect(res, location, status = 301) {
  res.writeHead(status, { Location: location, 'Cache-Control': 'no-cache' });
  res.end();
}

function readBody(req, limitBytes) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limitBytes) {
        reject(new HttpError(413, 'Request too large.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function readJson(req, limitBytes = 10_000) {
  if (!/^application\/json\b/i.test(req.headers['content-type'] || '')) {
    throw new HttpError(415, 'Content-Type must be application/json.');
  }
  const raw = await readBody(req, limitBytes);
  try {
    const data = JSON.parse(raw || '{}');
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('not an object');
    return data;
  } catch {
    throw new HttpError(400, 'Invalid JSON body.');
  }
}

/* ---------- validation ---------- */

function validateCustomer(body) {
  const errors = {};
  const name = String(body.name ?? '').trim().replace(/\s+/g, ' ');
  if (name.length < 2 || name.length > 80 || !/^[\p{L}\p{M}' .-]+$/u.test(name)) {
    errors.name = 'Please enter your full name (letters only).';
  }
  const email = String(body.email ?? '').trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    errors.email = 'Please enter a valid email address.';
  }
  let phone = String(body.phone ?? '').replace(/[\s().-]/g, '');
  if (/^[6-9]\d{9}$/.test(phone)) phone = `+91${phone}`;
  else if (/^0[6-9]\d{9}$/.test(phone)) phone = `+91${phone.slice(1)}`;
  else if (/^91[6-9]\d{9}$/.test(phone)) phone = `+${phone}`;
  const validIndian = /^\+91[6-9]\d{9}$/.test(phone);
  const validIntl = /^\+(?!91)\d{8,15}$/.test(phone);
  if (!validIndian && !validIntl) errors.phone = 'Please enter a valid 10-digit mobile number.';
  if (body.acceptTerms !== true) errors.acceptTerms = 'Please accept the terms to continue.';
  if (Object.keys(errors).length) throw new HttpError(422, 'Please check the highlighted fields.', { fields: errors });
  return { name, email, phone };
}

const ID_RE = {
  order: /^order_[A-Za-z0-9]{6,40}$/,
  payment: /^pay_[A-Za-z0-9]{6,40}$/,
  signature: /^[a-f0-9]{64}$/,
};

/* ---------- SEO files ---------- */

function robotsTxt(config) {
  return `User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /thank-you\n\nSitemap: ${config.siteUrl}/sitemap.xml\n`;
}

function sitemapXml(config, routes) {
  const urls = routes
    .filter((r) => r !== '/thank-you')
    .map((r) => `  <url><loc>${config.siteUrl}${r}</loc><changefreq>${r === '/' ? 'weekly' : 'yearly'}</changefreq><priority>${r === '/' ? '1.0' : '0.4'}</priority></url>`)
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

/* ---------- app ---------- */

function createApp({ getConfig, store, razorpay, log = console }) {
  const boot = getConfig();
  const publicDir = path.join(boot.root, 'public');
  const viewsDir = path.join(boot.root, 'views');
  const cache = boot.isProduction;
  const renderer = createRenderer({ viewsDir, publicDir, getConfig, cache, log });
  const limits = {
    orders: createRateLimiter({ windowMs: 60_000, max: 10 }),
    verify: createRateLimiter({ windowMs: 60_000, max: 30 }),
    status: createRateLimiter({ windowMs: 60_000, max: 90 }),
  };
  const staticCache = new Map();

  function rateLimit(limiter, ip, res) {
    const result = limiter(ip);
    if (result.allowed) return false;
    res.setHeader('Retry-After', String(result.retryAfterSec));
    sendJson(res, 429, { error: 'Too many attempts. Please wait a minute and try again.' });
    return true;
  }

  async function markPaid(config, orderId, payment, source) {
    const existing = store.get(orderId);
    if (existing?.status === 'paid') return existing;
    const customer = existing?.customer || {
      name: payment.notes?.name || '',
      email: payment.email || payment.notes?.email || '',
      phone: payment.contact || payment.notes?.phone || '',
    };
    const order = await store.upsert(orderId, {
      status: 'paid',
      mode: existing?.mode || config.payments.mode,
      paymentId: payment.id,
      paymentStatus: payment.status || 'unknown',
      method: payment.method || null,
      amount: payment.amount ?? existing?.amount,
      currency: payment.currency || 'INR',
      customer,
      paidAt: new Date().toISOString(),
      confirmedBy: source,
    });
    log.info(`[payment] PAID ${orderId} (${payment.id}) ₹${(order.amount || 0) / 100} ${customer.email} via ${source}`);
    return order;
  }

  /* ----- POST /api/orders ----- */
  async function createOrder(req, res, config, ip) {
    if (rateLimit(limits.orders, ip, res)) return;
    const customer = validateCustomer(await readJson(req));
    const { course, payments, site } = config;
    const receipt = `pfx_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
    const base = { name: site.brand.name, description: course.name, prefill: { name: customer.name, email: customer.email, contact: customer.phone } };

    if (payments.mode === 'demo') {
      const orderId = `order_demo${crypto.randomBytes(10).toString('hex')}`;
      await store.upsert(orderId, { status: 'created', mode: 'demo', amount: course.amountPaise, currency: 'INR', customer, receipt, course: course.id });
      return sendJson(res, 200, { mode: 'demo', orderId, amount: course.amountPaise, currency: 'INR', ...base });
    }

    let order;
    try {
      order = await razorpay.createOrder({
        amount: course.amountPaise,
        currency: 'INR',
        receipt,
        notes: { course: course.name, name: customer.name, email: customer.email, phone: customer.phone },
      });
    } catch (err) {
      log.error(`[payment] could not create Razorpay order: ${err.message}`);
      throw new HttpError(502, 'Payment gateway is not responding. Please try again in a moment.');
    }
    await store.upsert(order.id, { status: 'created', mode: payments.mode, amount: order.amount, currency: order.currency, customer, receipt, course: course.id });
    return sendJson(res, 200, { mode: payments.mode, keyId: payments.keyId, orderId: order.id, amount: order.amount, currency: order.currency, ...base });
  }

  /* ----- POST /api/payments/verify ----- */
  async function verifyPayment(req, res, config, ip) {
    if (rateLimit(limits.verify, ip, res)) return;
    const body = await readJson(req);
    const { payments } = config;

    if (body.demo === true) {
      const order = typeof body.orderId === 'string' ? store.get(body.orderId) : null;
      if (payments.mode !== 'demo' || !order || order.mode !== 'demo') throw new HttpError(400, 'Demo checkout is not available.');
      await markPaid(config, body.orderId, { id: `pay_demo${crypto.randomBytes(6).toString('hex')}`, status: 'captured', method: 'demo', amount: order.amount }, 'demo');
      return sendJson(res, 200, { ok: true, redirect: `/thank-you?order=${encodeURIComponent(body.orderId)}` });
    }

    const orderId = body.razorpay_order_id;
    const paymentId = body.razorpay_payment_id;
    const signature = body.razorpay_signature;
    if (payments.mode === 'demo') throw new HttpError(400, 'Payments are not configured.');
    if (!ID_RE.order.test(orderId || '') || !ID_RE.payment.test(paymentId || '') || !ID_RE.signature.test(signature || '')) {
      throw new HttpError(400, 'Invalid payment details.');
    }
    if (!verifyPaymentSignature({ orderId, paymentId, signature, keySecret: payments.keySecret })) {
      log.warn(`[payment] signature mismatch for ${orderId} / ${paymentId} from ${ip}`);
      throw new HttpError(400, 'Payment verification failed. If money was deducted, it will be refunded automatically, or contact support.');
    }

    // The signature proves Razorpay processed this payment for this order.
    // Next, confirm the amount and make sure the payment is captured.
    const stored = store.get(orderId);
    let payment = { id: paymentId, status: 'unknown' };
    try {
      payment = await razorpay.fetchPayment(paymentId);
      if (payment.order_id !== orderId) throw new HttpError(400, 'Payment does not belong to this order.');
      if (stored && payment.amount !== stored.amount) {
        log.error(`[payment] amount mismatch on ${orderId}: expected ${stored.amount}, got ${payment.amount}`);
        throw new HttpError(400, 'Payment amount does not match the order. Please contact support.');
      }
      payment = await ensureCaptured(razorpay, payment);
      if (payment.status !== 'captured') {
        throw new HttpError(402, 'Payment is not complete yet. Please contact support if money was deducted.', { paymentStatus: payment.status });
      }
    } catch (err) {
      if (err instanceof HttpError) throw err;
      // Razorpay API unreachable: the signature is valid, so record the payment;
      // the webhook (or auto-capture) completes it.
      log.warn(`[payment] could not confirm ${paymentId} with Razorpay (${err.message}); recorded from verified signature.`);
    }
    await markPaid(config, orderId, payment, 'checkout');
    return sendJson(res, 200, { ok: true, redirect: `/thank-you?order=${encodeURIComponent(orderId)}` });
  }

  /* ----- POST /api/webhooks/razorpay ----- */
  async function razorpayWebhook(req, res, config) {
    const rawBody = await readBody(req, 1_000_000);
    const { webhookSecret, mode } = config.payments;
    if (!webhookSecret || mode === 'demo') return sendJson(res, 503, { error: 'Webhook not configured.' });
    if (!verifyWebhookSignature({ rawBody, signature: req.headers['x-razorpay-signature'], webhookSecret })) {
      log.warn('[webhook] invalid signature');
      return sendJson(res, 400, { error: 'Invalid signature.' });
    }
    let event;
    try {
      event = JSON.parse(rawBody);
    } catch {
      return sendJson(res, 400, { error: 'Invalid JSON.' });
    }
    const payment = event?.payload?.payment?.entity;
    const orderId = event?.payload?.order?.entity?.id || payment?.order_id;
    const known = orderId ? store.get(orderId) : null;

    try {
      switch (event.event) {
        case 'payment.authorized':
          if (payment && known) {
            const captured = await ensureCaptured(razorpay, payment);
            if (captured.status === 'captured') await markPaid(config, orderId, captured, 'webhook');
          }
          break;
        case 'payment.captured':
        case 'order.paid':
          if (payment && orderId && (known || payment.notes?.course === config.course.name)) {
            await markPaid(config, orderId, payment, 'webhook');
          }
          break;
        case 'payment.failed':
          if (known && known.status !== 'paid') {
            await store.upsert(orderId, { lastError: payment?.error_description || 'Payment failed', status: 'failed' });
          }
          break;
        default:
          break;
      }
    } catch (err) {
      log.error(`[webhook] ${event.event} handling failed: ${err.message}`);
      return sendJson(res, 500, { error: 'Processing failed.' }); // Razorpay retries
    }
    return sendJson(res, 200, { ok: true });
  }

  /* ----- GET /api/orders/:id ----- */
  function orderStatus(res, config, orderId, ip) {
    if (rateLimit(limits.status, ip, res)) return;
    const order = store.get(orderId);
    if (!order) return sendJson(res, 404, { status: 'not_found' });
    const paid = order.status === 'paid';
    const demo = order.mode === 'demo';
    const firstName = String(order.customer?.name || '').split(' ')[0];
    return sendJson(res, 200, {
      status: order.status,
      demo,
      orderId,
      paymentId: paid ? order.paymentId : null,
      firstName,
      course: config.course.name,
      amountLabel: `₹${((order.amount || 0) / 100).toLocaleString('en-IN')}`,
      paidAt: paid ? order.paidAt : null,
      // Private links are only revealed for real, verified payments.
      accessUrl: paid && !demo ? config.delivery.accessUrl || null : null,
      communityUrl: paid && !demo ? config.delivery.communityUrl || null : null,
    });
  }

  async function handleApi(req, res, url, config) {
    const ip = clientIp(req, config.trustProxy);
    const p = url.pathname;
    if (p === '/api/orders' && req.method === 'POST') return createOrder(req, res, config, ip);
    if (p === '/api/payments/verify' && req.method === 'POST') return verifyPayment(req, res, config, ip);
    if (p === '/api/webhooks/razorpay' && req.method === 'POST') return razorpayWebhook(req, res, config);
    const match = p.match(/^\/api\/orders\/([A-Za-z0-9_]{6,64})$/);
    if (match && (req.method === 'GET' || req.method === 'HEAD')) return orderStatus(res, config, match[1], ip);
    return sendJson(res, 404, { error: 'Not found.' });
  }

  /* ----- static files ----- */
  async function serveStatic(req, res, pathname, url) {
    if (pathname.includes('\0') || pathname.split('/').some((seg) => seg.startsWith('.'))) return false;
    const filePath = path.resolve(publicDir, `.${pathname}`);
    if (!filePath.startsWith(publicDir + path.sep)) return false;
    let stat;
    try {
      stat = await fs.promises.stat(filePath);
    } catch {
      return false;
    }
    if (!stat.isFile()) return false;

    const type = MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
    let entry = staticCache.get(filePath);
    if (!entry || entry.mtimeMs !== stat.mtimeMs) {
      const body = await fs.promises.readFile(filePath);
      entry = {
        mtimeMs: stat.mtimeMs,
        body,
        etag: `W/"${crypto.createHash('sha1').update(body).digest('base64url').slice(0, 16)}"`,
        gzipped: COMPRESSIBLE.test(type) && body.length > 1024 ? zlib.gzipSync(body) : null,
      };
      if (cache) staticCache.set(filePath, entry);
    }
    if (req.headers['if-none-match'] === entry.etag) {
      res.writeHead(304, { ETag: entry.etag });
      res.end();
      return true;
    }
    const versioned = url.searchParams.has('v');
    const cacheControl = !cache
      ? 'no-cache'
      : versioned
        ? 'public, max-age=31536000, immutable'
        : /\.(png|jpe?g|webp|avif|svg|ico|woff2?)$/i.test(filePath)
          ? 'public, max-age=604800'
          : 'public, max-age=600';
    sendBody(req, res, 200, type, entry.body, cacheControl, { etag: entry.etag, gzipped: entry.gzipped });
    return true;
  }

  function renderPage(req, res, route) {
    const { html, status } = renderer.render(route);
    sendBody(req, res, status, 'text/html; charset=utf-8', html, 'no-cache');
  }

  return async function handler(req, res) {
    let config;
    try {
      config = getConfig();
    } catch (err) {
      log.error(err.message);
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end(`Configuration error:\n${err.message}`);
    }
    const secure = isSecureRequest(req, config.trustProxy);
    for (const [name, value] of Object.entries(securityHeaders({ secure }))) res.setHeader(name, value);

    let url;
    let pathname;
    try {
      url = new URL(req.url, 'http://localhost');
      pathname = decodeURIComponent(url.pathname);
    } catch {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Bad request');
    }

    try {
      if (pathname.startsWith('/api/')) return await handleApi(req, res, url, config);

      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405, { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('Method not allowed');
      }
      if (pathname === '/healthz') return sendBody(req, res, 200, 'text/plain; charset=utf-8', 'ok', 'no-store');
      if (pathname === '/robots.txt') return sendBody(req, res, 200, 'text/plain; charset=utf-8', robotsTxt(config), 'public, max-age=3600');
      if (pathname === '/sitemap.xml') return sendBody(req, res, 200, 'application/xml; charset=utf-8', sitemapXml(config, renderer.routes), 'public, max-age=3600');

      // Friendly URLs: /terms.html → /terms, /terms/ → /terms, /index.html → /
      const cleaned = pathname === '/index.html' ? '/' : pathname.replace(/\.html$/, '').replace(/(.)\/+$/, '$1');
      if (cleaned !== pathname && renderer.routes.includes(cleaned)) return redirect(res, cleaned + url.search);
      if (renderer.routes.includes(pathname)) return renderPage(req, res, pathname);

      if (await serveStatic(req, res, pathname, url)) return;
      return renderPage(req, res, pathname);
    } catch (err) {
      if (err instanceof HttpError) {
        if (!res.headersSent) sendJson(res, err.status, { error: err.message, ...err.extra });
        return;
      }
      log.error('[server] unexpected error:', err);
      if (!res.headersSent) {
        if (pathname.startsWith('/api/')) sendJson(res, 500, { error: 'Something went wrong. Please try again.' });
        else {
          res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end('Something went wrong.');
        }
      }
    }
  };
}

module.exports = { createApp, validateCustomer, HttpError };

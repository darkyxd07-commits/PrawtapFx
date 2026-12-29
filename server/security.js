'use strict';

// Third-party origins the site needs: Razorpay Checkout, TradingView ticker,
// Google Fonts and (optional) YouTube/Vimeo preview video.
const CSP = [
  "default-src 'self'",
  "script-src 'self' https://checkout.razorpay.com https://*.razorpay.com https://s3.tradingview.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob: https:",
  "connect-src 'self' https://*.razorpay.com",
  "frame-src 'self' https://*.razorpay.com https://*.tradingview.com https://*.tradingview-widget.com https://www.youtube-nocookie.com https://www.youtube.com https://player.vimeo.com",
  "form-action 'self' https://*.razorpay.com",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'self'",
].join('; ');

function securityHeaders({ secure }) {
  const headers = {
    'Content-Security-Policy': secure ? `${CSP}; upgrade-insecure-requests` : CSP,
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), browsing-topics=()',
  };
  if (secure) headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains';
  return headers;
}

/** Client IP, honouring X-Forwarded-For only for the configured number of proxies. */
function clientIp(req, trustProxy) {
  const direct = req.socket?.remoteAddress || 'unknown';
  if (!trustProxy) return direct;
  const forwarded = String(req.headers['x-forwarded-for'] || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return forwarded[forwarded.length - trustProxy] || forwarded[0] || direct;
}

function isSecureRequest(req, trustProxy) {
  if (req.socket?.encrypted) return true;
  return Boolean(trustProxy) && String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https';
}

/** Fixed-window in-memory rate limiter. */
function createRateLimiter({ windowMs, max }) {
  const hits = new Map();
  const sweep = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits) if (entry.resetAt <= now) hits.delete(key);
  }, windowMs);
  sweep.unref();

  return function check(key) {
    const now = Date.now();
    let entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }
    entry.count += 1;
    return { allowed: entry.count <= max, retryAfterSec: Math.ceil((entry.resetAt - now) / 1000) };
  };
}

module.exports = { securityHeaders, clientIp, isSecureRequest, createRateLimiter };

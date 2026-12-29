'use strict';

const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const SITE_CONFIG_FILE = path.join(ROOT, 'site.config.js');

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

function loadSiteConfig({ fresh = false } = {}) {
  if (fresh) delete require.cache[require.resolve(SITE_CONFIG_FILE)];
  return require(SITE_CONFIG_FILE);
}

function fail(message) {
  throw new Error(`site.config.js: ${message}`);
}

function formatDuration(totalMinutes) {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (!h) return `${m}m`;
  return m ? `${h}h ${m}m` : `${h}h`;
}

/** Replaces {key} placeholders in config text, e.g. "{refundDays} days". */
function fillPlaceholders(text, values) {
  return String(text).replace(/\{(\w+)\}/g, (match, key) => (key in values ? String(values[key]) : match));
}

/**
 * Builds the runtime configuration from site.config.js and environment variables.
 * Throws with a readable message when a required value is invalid.
 */
function buildConfig({ env = process.env, fresh = false } = {}) {
  const site = loadSiteConfig({ fresh });

  const price = Number(site.course?.price);
  const mrp = Number(site.course?.mrp ?? price);
  if (!Number.isInteger(price) || price < 1) fail('course.price must be a whole number of rupees (minimum 1).');
  if (!Number.isFinite(mrp) || mrp < price) fail('course.mrp must be a number greater than or equal to course.price.');
  if ((site.course.currency || 'INR') !== 'INR') fail('only INR is supported for course.currency.');
  if (!Array.isArray(site.curriculum) || site.curriculum.length === 0) fail('curriculum must list at least one module.');

  const lessonsCount = site.curriculum.reduce((sum, m) => sum + m.lessons.length, 0);
  const totalMinutes = site.curriculum.reduce((sum, m) => sum + m.lessons.reduce((s, l) => s + Number(l[1] || 0), 0), 0);
  const placeholders = {
    modules: site.curriculum.length,
    lessons: lessonsCount,
    hours: Math.floor(totalMinutes / 60),
    language: site.course.language,
    refundDays: site.course.refundDays,
    price: inr.format(price),
  };

  const keyId = (env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = (env.RAZORPAY_KEY_SECRET || '').trim();
  const hasKeys = Boolean(keyId && keySecret);
  if (Boolean(keyId) !== Boolean(keySecret)) {
    throw new Error('.env: set both RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET, or leave both empty for demo mode.');
  }
  const paymentMode = hasKeys ? (keyId.startsWith('rzp_live_') ? 'live' : 'test') : 'demo';

  const siteUrl = String(env.SITE_URL || site.brand.siteUrl || '').replace(/\/+$/, '');
  const whatsappDigits = String(site.contact.whatsapp || '').replace(/\D/g, '');

  return {
    root: ROOT,
    isProduction: env.NODE_ENV === 'production',
    port: Number(env.PORT) || 3000,
    trustProxy: Math.max(0, Number.parseInt(env.TRUST_PROXY ?? '1', 10) || 0),
    dataDir: path.resolve(ROOT, env.DATA_DIR || './data'),
    siteUrl,
    site,
    placeholders,
    fill: (text) => fillPlaceholders(text, placeholders),
    course: {
      id: 'master-forex-with-prawtap',
      name: site.course.name,
      price,
      mrp,
      currency: 'INR',
      amountPaise: price * 100,
      priceLabel: inr.format(price),
      mrpLabel: inr.format(mrp),
      discountLabel: inr.format(mrp - price),
      hasDiscount: mrp > price,
      discountState: mrp > price ? 'has-discount' : 'no-discount',
      discountPct: mrp > price ? Math.round((1 - price / mrp) * 100) : 0,
      modulesCount: site.curriculum.length,
      lessonsCount,
      totalMinutes,
      durationLabel: formatDuration(totalMinutes),
      hoursLabel: `${Math.floor(totalMinutes / 60)}+`,
    },
    payments: {
      mode: paymentMode,
      keyId,
      keySecret,
      webhookSecret: (env.RAZORPAY_WEBHOOK_SECRET || '').trim(),
    },
    delivery: {
      accessUrl: (env.COURSE_ACCESS_URL || '').trim(),
      communityUrl: (env.COMMUNITY_URL || '').trim(),
    },
    whatsappDigits,
  };
}

module.exports = { buildConfig, formatDuration, fillPlaceholders, inr };

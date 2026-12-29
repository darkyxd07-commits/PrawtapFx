'use strict';

const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

/** Loads .env without overriding variables already set by your host. */
function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  if (typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(file);
    return;
  }
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match || match[1] in process.env) continue;
    process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}

try {
  loadEnvFile(path.join(ROOT, '.env'));
} catch (err) {
  console.error(`\n✖ Could not read .env: ${err.message}\n`);
  process.exit(1);
}

const { buildConfig } = require('./config');
const { OrderStore } = require('./store');
const { createRazorpayClient } = require('./payments');
const { createApp } = require('./app');

let config;
try {
  config = buildConfig();
} catch (err) {
  console.error(`\n✖ ${err.message}\n`);
  process.exit(1);
}

const store = new OrderStore(config.dataDir);
const razorpay = config.payments.mode === 'demo' ? null : createRazorpayClient(config.payments);

// In development, site.config.js is re-read on every request so edits show up on refresh.
const getConfig = config.isProduction
  ? () => config
  : () => {
      try {
        return buildConfig({ fresh: true });
      } catch (err) {
        console.error(`✖ ${err.message} (still using the last valid settings)`);
        return config;
      }
    };

const server = http.createServer(createApp({ getConfig, store, razorpay }));
server.headersTimeout = 20_000;
server.requestTimeout = 30_000;
server.keepAliveTimeout = 5_000;

server.listen(config.port, () => {
  const modeText = {
    demo: 'DEMO (no real payments; add Razorpay keys in .env to go live)',
    test: 'Razorpay TEST mode (use test cards/UPI; no real money)',
    live: 'Razorpay LIVE mode (real payments)',
  }[config.payments.mode];
  console.log(`\n  PRAWTAP FX is running → http://localhost:${config.port}`);
  console.log(`  Payments: ${modeText}`);
  if (config.payments.mode !== 'demo' && !config.payments.webhookSecret) {
    console.log('  Tip: set RAZORPAY_WEBHOOK_SECRET so payments are confirmed even if a buyer closes the tab.');
  }
  if (config.payments.mode !== 'demo' && !config.delivery.accessUrl) {
    console.log('  Tip: set COURSE_ACCESS_URL so buyers see their course link right after paying.');
  }
  console.log('');
});

function shutdown(signal) {
  console.log(`\n${signal} received, shutting down…`);
  server.close(async () => {
    await store.writeChain;
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 5000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

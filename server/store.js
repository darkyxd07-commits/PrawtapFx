'use strict';

const fs = require('node:fs');
const path = require('node:path');

const UNPAID_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Small JSON-file store for orders. Writes are atomic (temp file + rename)
 * and serialised, so concurrent updates never corrupt the file.
 * Your Razorpay Dashboard remains the source of truth for payments.
 */
class OrderStore {
  constructor(dataDir) {
    this.file = path.join(dataDir, 'orders.json');
    this.orders = {};
    this.writeChain = Promise.resolve();
    fs.mkdirSync(dataDir, { recursive: true });
    if (fs.existsSync(this.file)) {
      try {
        this.orders = JSON.parse(fs.readFileSync(this.file, 'utf8')) || {};
      } catch (err) {
        const backup = `${this.file}.corrupt-${Date.now()}`;
        fs.renameSync(this.file, backup);
        console.error(`[store] orders.json was unreadable; moved it to ${backup}`);
      }
    }
    this.pruneUnpaid();
  }

  get(orderId) {
    return Object.prototype.hasOwnProperty.call(this.orders, orderId) ? this.orders[orderId] : null;
  }

  async upsert(orderId, patch) {
    const now = new Date().toISOString();
    const current = this.get(orderId);
    this.orders[orderId] = { ...(current || { createdAt: now }), ...patch, updatedAt: now };
    await this.persist();
    return this.orders[orderId];
  }

  /** Drops checkout attempts that were never paid, after 7 days. */
  pruneUnpaid(now = Date.now()) {
    let removed = 0;
    for (const [id, order] of Object.entries(this.orders)) {
      if (order.status !== 'paid' && now - Date.parse(order.createdAt || 0) > UNPAID_RETENTION_MS) {
        delete this.orders[id];
        removed += 1;
      }
    }
    if (removed) this.persist();
    return removed;
  }

  persist() {
    const snapshot = JSON.stringify(this.orders, null, 2);
    this.writeChain = this.writeChain
      .then(async () => {
        const tmp = `${this.file}.${process.pid}.tmp`;
        await fs.promises.writeFile(tmp, snapshot, { mode: 0o600 });
        await fs.promises.rename(tmp, this.file);
      })
      .catch((err) => console.error('[store] failed to save orders:', err.message));
    return this.writeChain;
  }
}

module.exports = { OrderStore };

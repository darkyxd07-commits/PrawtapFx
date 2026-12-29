/* PRAWTAP FX · enrollment confirmation page */
(() => {
  'use strict';

  const card = document.querySelector('[data-ty]');
  if (!card) return;
  const orderId = new URLSearchParams(location.search).get('order') || '';
  const show = (name) => card.querySelectorAll('[data-state]').forEach((el) => { el.hidden = el.dataset.state !== name; });
  const set = (sel, value) => { const el = card.querySelector(sel); if (el) el.textContent = value; };

  if (!/^order_[A-Za-z0-9]{6,60}$/.test(orderId)) {
    show('error');
    return;
  }

  const MAX_TRIES = 40;
  let tries = 0;

  async function check() {
    tries += 1;
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}`, { headers: { Accept: 'application/json' } });
      if (res.status === 404) { show('error'); return; }
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      if (data.status === 'paid') { renderPaid(data); return; }
      show('pending');
      set('[data-order-id-pending]', orderId);
    } catch {
      if (tries === 1) show('pending');
    }
    if (tries < MAX_TRIES) setTimeout(check, 3000);
  }

  function renderPaid(d) {
    set('[data-first-name]', d.firstName || 'trader');
    set('[data-order-id]', d.orderId);
    set('[data-payment-id]', d.paymentId || '—');
    set('[data-amount]', d.amountLabel || '—');
    card.querySelector('[data-demo]').hidden = !d.demo;
    const access = card.querySelector('[data-access-link]');
    if (d.accessUrl) { access.href = d.accessUrl; access.hidden = false; }
    const community = card.querySelector('[data-community-link]');
    if (d.communityUrl) { community.href = d.communityUrl; community.hidden = false; }
    const brand = card.dataset.brand || '';
    const text = `Hi ${brand}, I just enrolled in ${d.course}. My Order ID is ${d.orderId}.`;
    card.querySelector('[data-wa-link]').href = `https://wa.me/${card.dataset.wa}?text=${encodeURIComponent(text)}`;
    show('paid');
    confetti();
  }

  function confetti() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const canvas = document.querySelector('[data-confetti]');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = window.innerWidth;
    const H = window.innerHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const colors = ['#f2c464', '#fff1c4', '#19e3a1', '#7dffd2', '#ffffff', '#d69a2d'];
    const pieces = Array.from({ length: 160 }, () => ({
      x: W / 2 + (Math.random() - 0.5) * W * 0.3,
      y: H * 0.32,
      vx: (Math.random() - 0.5) * 13,
      vy: -Math.random() * 13 - 4,
      w: Math.random() * 7 + 4,
      h: Math.random() * 4 + 3,
      r: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.3,
      c: colors[Math.floor(Math.random() * colors.length)],
    }));
    const start = performance.now();
    const frame = (now) => {
      const t = now - start;
      ctx.clearRect(0, 0, W, H);
      ctx.globalAlpha = Math.max(0, 1 - Math.max(0, t - 3200) / 900);
      for (const p of pieces) {
        p.vy += 0.32;
        p.vx *= 0.99;
        p.x += p.vx;
        p.y += p.vy;
        p.r += p.vr;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.r);
        ctx.fillStyle = p.c;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      if (t < 4100) requestAnimationFrame(frame); else ctx.clearRect(0, 0, W, H);
    };
    requestAnimationFrame(frame);
  }

  check();
})();

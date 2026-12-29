/* PRAWTAP FX · hero visuals: neural particle field + animated Smart Money Concepts chart */
(() => {
  'use strict';

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  const C = { em: '#19e3a1', rose: '#ff5c7a', gold: '#f2c464', cyan: '#46d3ff', text: '#f4f2ec', grid: 'rgba(255,255,255,.05)', axis: 'rgba(111,119,137,.95)' };
  const MONO = '"JetBrains Mono", ui-monospace, Menlo, Consolas, monospace';
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);

  function fitCanvas(canvas, ctx) {
    const r = canvas.getBoundingClientRect();
    const w = Math.max(1, r.width);
    const h = Math.max(1, r.height);
    canvas.width = Math.round(w * DPR);
    canvas.height = Math.round(h * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    return { w, h };
  }

  /** Calls draw(now) every frame, but only while the element is on screen and the tab is visible. */
  function loopWhileVisible(el, draw) {
    let raf = 0;
    let visible = false;
    const tick = (now) => { draw(now); raf = requestAnimationFrame(tick); };
    const start = () => { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(tick); };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; };
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) start(); else stop(); }).observe(el);
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  }

  /* ---------- 1. Neural particle field ---------- */
  const net = document.querySelector('[data-net]');
  if (net) {
    const ctx = net.getContext('2d');
    const mouse = { x: -9999, y: -9999 };
    const LINK = 130;
    let size = { w: 0, h: 0 };
    let pts = [];
    const build = () => {
      size = fitCanvas(net, ctx);
      const count = Math.round(clamp((size.w * size.h) / 15000, 26, 95));
      pts = Array.from({ length: count }, () => ({
        x: Math.random() * size.w,
        y: Math.random() * size.h,
        vx: (Math.random() - 0.5) * 0.3,
        vy: (Math.random() - 0.5) * 0.3,
        r: Math.random() * 1.4 + 0.5,
        gold: Math.random() < 0.72,
      }));
    };
    const draw = () => {
      const { w, h } = size;
      ctx.clearRect(0, 0, w, h);
      for (const p of pts) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > w) p.vx *= -1;
        if (p.y < 0 || p.y > h) p.vy *= -1;
        const dx = p.x - mouse.x;
        const dy = p.y - mouse.y;
        const d = Math.hypot(dx, dy);
        if (d < 150 && d > 0.1) {
          const f = (1 - d / 150) * 0.9;
          p.x += (dx / d) * f;
          p.y += (dy / d) * f;
        }
      }
      ctx.lineWidth = 0.6;
      for (let i = 0; i < pts.length; i += 1) {
        const a = pts[i];
        for (let j = i + 1; j < pts.length; j += 1) {
          const b = pts[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < LINK * LINK) {
            ctx.strokeStyle = `rgba(242,196,100,${((1 - Math.sqrt(d2) / LINK) * 0.2).toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }
      for (const p of pts) {
        ctx.fillStyle = p.gold ? 'rgba(242,196,100,.85)' : 'rgba(70,211,255,.85)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    build();
    let resizeTimer;
    window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(build, 200); });
    const heroEl = net.closest('.hero') || document.body;
    heroEl.addEventListener('pointermove', (e) => {
      const r = net.getBoundingClientRect();
      mouse.x = e.clientX - r.left;
      mouse.y = e.clientY - r.top;
    }, { passive: true });
    heroEl.addEventListener('pointerleave', () => { mouse.x = -9999; mouse.y = -9999; });
    if (reduce) draw(); else loopWhileVisible(net, draw);
  }

  /* ---------- 2. Terminal chart: one complete SMC trade, candle by candle ---------- */
  const chart = document.querySelector('[data-chart]');
  if (chart) initChart(chart);

  function initChart(canvas) {
    const ctx = canvas.getContext('2d');
    const terminal = canvas.closest('[data-terminal]');
    const priceEl = terminal && terminal.querySelector('[data-price]');
    const changeEl = terminal && terminal.querySelector('[data-change]');
    const aiEl = terminal && terminal.querySelector('[data-ai-text]');
    const chips = Array.from(document.querySelectorAll('.hero [data-phase]'));
    const N = 44;
    const CANDLE_MS = 125;
    const HOLD_MS = 3800;
    const FADE_MS = 600;
    // Downtrend → equal lows → sweep → break of structure → order-block retest → rally to target.
    const KEY = [[0, 0.62], [3, 0.55], [5, 0.58], [9, 0.4], [10, 0.37], [11, 0.41], [12, 0.39], [13, 0.37], [14, 0.4], [15, 0.41], [16, 0.385], [17, 0.47], [18, 0.55], [19, 0.61], [20, 0.66], [21, 0.7], [22, 0.66], [24, 0.58], [26, 0.47], [27, 0.43], [28, 0.5], [30, 0.58], [33, 0.66], [36, 0.74], [39, 0.84], [43, 0.92]];
    const toPrice = (v) => 1.16 + (v - 0.5) * 0.012;
    const fmt = (v) => toPrice(v).toFixed(5);

    let size = fitCanvas(canvas, ctx);
    let sc = null;
    let t0 = 0;
    let phase = '';
    let reached = new Set();
    let typing = { text: '', start: 0, shown: -1 };
    let lastPrice = '';

    const base = (i) => {
      for (let k = 0; k < KEY.length - 1; k += 1) {
        const [i0, v0] = KEY[k];
        const [i1, v1] = KEY[k + 1];
        if (i >= i0 && i <= i1) return v0 + ((v1 - v0) * (i - i0)) / (i1 - i0);
      }
      return KEY[KEY.length - 1][1];
    };

    function buildScenario() {
      const candles = [];
      let prev = base(0) + 0.01;
      for (let i = 0; i < N; i += 1) {
        const o = prev;
        let c = base(i) + (Math.random() - 0.5) * 0.028;
        if (i === 15) c = Math.max(c, 0.405);
        if (i === 16) c = Math.min(c, o - 0.022);
        let h = Math.max(o, c) + Math.random() * 0.02 + 0.004;
        let l = Math.min(o, c) - Math.random() * 0.02 - 0.004;
        if (i === 10 || i === 13) l = 0.352;
        if (i === 15) l = 0.29;
        if (i === 5) h = Math.max(h, 0.605);
        candles.push({ o, h, l, c });
        prev = c;
      }
      const ob = candles[16];
      const obTop = Math.max(ob.o, ob.c);
      // Make the pullback wick into the order block.
      const tap = candles[27];
      tap.l = Math.min(tap.l, obTop - 0.006);
      const swingHigh = candles[5].h;
      let bosI = candles.findIndex((k, i) => i > 16 && k.c > swingHigh);
      if (bosI < 0) bosI = 19;
      let entryI = candles.findIndex((k, i) => i >= 22 && k.l <= obTop);
      if (entryI < 0) entryI = 27;
      const entry = obTop;
      const sl = candles[15].l - 0.006;
      const tp = entry + 3 * (entry - sl);
      let tpI = candles.findIndex((k, i) => i > entryI && k.h >= tp);
      if (tpI < 0) tpI = N - 1;
      const lows = candles.map((k) => k.l);
      const highs = candles.map((k) => k.h);
      const min = Math.min(...lows, sl) - 0.03;
      const max = Math.max(...highs, tp) + 0.03;
      const phases = [
        [0, 'structure'], [10, 'liquidity'], [15.6, 'sweep'], [bosI + 0.6, 'bos'],
        [22, 'retest'], [entryI + 0.5, 'entry'], [entryI + 3, 'run'], [tpI + 0.4, 'target'],
      ];
      return { candles, ob: { top: obTop, bot: ob.l }, liq: 0.352, swingHigh, bosI, entry, sl, tp, entryI, tpI, min, max, phases };
    }

    const MESSAGES = {
      structure: () => 'Scanning structure · lower highs, sellers in control',
      liquidity: () => `Equal lows near ${fmt(sc.liq)} · sell-side liquidity below`,
      sweep: () => 'Liquidity swept ✓ stops taken below the lows',
      bos: () => 'Break of structure ✓ bias flips bullish',
      retest: () => 'Pullback toward the order block · waiting for entry',
      entry: () => `Entry ${fmt(sc.entry)} · stop below the sweep · risk 1%`,
      run: () => 'Trade running · following the plan, no emotions',
      target: () => 'Target hit ✓ +3R · trade closed with discipline',
    };

    function setPhase(key, now) {
      if (key === phase) return;
      phase = key;
      reached.add(key);
      typing = { text: MESSAGES[key](), start: now, shown: -1 };
      chips.forEach((chip) => chip.classList.toggle('is-active', reached.has(chip.dataset.phase)));
    }

    function updateTyping(now) {
      if (!aiEl) return;
      const count = reduce ? typing.text.length : Math.min(typing.text.length, Math.floor((now - typing.start) / 20));
      if (count !== typing.shown) {
        typing.shown = count;
        aiEl.textContent = typing.text.slice(0, count);
      }
    }

    function dashed(x1, y1, x2, y2, color, dash = [4, 4], width = 1) {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.setLineDash(dash);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();
    }

    function tag(text, x, y, fg, bg, align = 'left') {
      ctx.font = `600 10px ${MONO}`;
      const w = ctx.measureText(text).width + 10;
      const left = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
      ctx.fillStyle = bg;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(left, y - 8, w, 16, 4); else ctx.rect(left, y - 8, w, 16);
      ctx.fill();
      ctx.fillStyle = fg;
      ctx.textBaseline = 'middle';
      ctx.fillText(text, left + 5, y + 0.5);
    }

    function render(progress, alpha, now) {
      const { w, h } = size;
      ctx.clearRect(0, 0, w, h);
      ctx.globalAlpha = alpha;
      const padL = 10;
      const padR = 62;
      const padT = 16;
      const padB = 14;
      const plotW = w - padL - padR;
      const plotH = h - padT - padB;
      const step = plotW / N;
      const bw = Math.max(2, step * 0.58);
      const X = (i) => padL + step * (i + 0.5);
      const Y = (v) => padT + (1 - (v - sc.min) / (sc.max - sc.min)) * plotH;
      const right = w - padR;
      const fade = (from, len = 1.5) => clamp((progress - from) / len, 0, 1);

      // Grid and price axis
      ctx.font = `500 10px ${MONO}`;
      ctx.textBaseline = 'middle';
      for (let g = 0; g <= 4; g += 1) {
        const v = sc.min + ((sc.max - sc.min) * g) / 4;
        const y = Y(v);
        ctx.strokeStyle = C.grid;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(right + 4, y);
        ctx.stroke();
        ctx.fillStyle = C.axis;
        ctx.fillText(fmt(v), right + 8, y);
      }

      // Sell-side liquidity (equal lows)
      let a = fade(13);
      if (a) {
        ctx.globalAlpha = alpha * a;
        dashed(X(9), Y(sc.liq), X(Math.min(progress, 16.5)), Y(sc.liq), C.cyan, [2, 4]);
        tag('$$$ Liquidity', X(9), Y(sc.liq) + 14, C.cyan, 'rgba(70,211,255,.12)');
      }
      // Sweep marker
      a = fade(15.5);
      if (a) {
        ctx.globalAlpha = alpha * a;
        const pulse = 6 + Math.sin(now / 260) * 1.5;
        ctx.strokeStyle = C.cyan;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(X(15), Y(sc.candles[15].l), pulse, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Break of structure
      a = fade(sc.bosI + 0.5);
      if (a) {
        ctx.globalAlpha = alpha * a;
        dashed(X(5), Y(sc.swingHigh), X(sc.bosI), Y(sc.swingHigh), 'rgba(244,242,236,.7)', [3, 4]);
        tag('BOS', (X(5) + X(sc.bosI)) / 2, Y(sc.swingHigh) - 12, C.text, 'rgba(244,242,236,.1)', 'center');
      }
      // Order block zone
      a = fade(sc.bosI + 1);
      if (a) {
        ctx.globalAlpha = alpha * a;
        const x0 = X(16) - bw;
        const y0 = Y(sc.ob.top);
        const y1 = Y(sc.ob.bot);
        ctx.fillStyle = 'rgba(242,196,100,.1)';
        ctx.fillRect(x0, y0, right - x0, y1 - y0);
        dashed(x0, y0, right, y0, 'rgba(242,196,100,.6)');
        dashed(x0, y1, right, y1, 'rgba(242,196,100,.6)');
        tag('Order Block', right - 4, y1 + 12, C.gold, 'rgba(242,196,100,.14)', 'right');
      }
      // Long position: entry, stop-loss, take-profit
      a = fade(sc.entryI + 0.4, 1.2);
      if (a) {
        ctx.globalAlpha = alpha * a;
        const x0 = X(sc.entryI) - bw / 2;
        const ye = Y(sc.entry);
        const yt = Y(sc.tp);
        const ys = Y(sc.sl);
        ctx.fillStyle = 'rgba(25,227,161,.1)';
        ctx.fillRect(x0, yt, right - x0, ye - yt);
        ctx.fillStyle = 'rgba(255,92,122,.1)';
        ctx.fillRect(x0, ye, right - x0, ys - ye);
        dashed(x0, yt, right, yt, C.em, [5, 3]);
        dashed(x0, ys, right, ys, C.rose, [5, 3]);
        dashed(x0, ye, right, ye, 'rgba(244,242,236,.55)', [2, 3]);
        tag('TP · 3R', x0 + 4, yt + 12, '#04140d', C.em);
        tag('SL', x0 + 4, ys - 12, '#2a0710', C.rose);
        // entry arrow
        ctx.fillStyle = C.em;
        ctx.beginPath();
        ctx.moveTo(X(sc.entryI), ye + 10);
        ctx.lineTo(X(sc.entryI) - 5, ye + 19);
        ctx.lineTo(X(sc.entryI) + 5, ye + 19);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = alpha;

      // Candles (the last one is still forming)
      const shown = Math.floor(progress);
      const partial = easeOut(progress - shown);
      let current = sc.candles[0].o;
      for (let i = 0; i <= Math.min(shown, N - 1); i += 1) {
        const k = sc.candles[i];
        let { o, h: hi, l: lo, c } = k;
        if (i === shown) {
          c = o + (k.c - o) * partial;
          hi = Math.max(o, c) + (k.h - Math.max(o, k.c)) * partial;
          lo = Math.min(o, c) - (Math.min(o, k.c) - k.l) * partial;
        }
        current = c;
        const col = c >= o ? C.em : C.rose;
        ctx.strokeStyle = col;
        ctx.fillStyle = col;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(X(i), Y(hi));
        ctx.lineTo(X(i), Y(lo));
        ctx.stroke();
        const top = Y(Math.max(o, c));
        ctx.fillRect(X(i) - bw / 2, top, bw, Math.max(1.2, Math.abs(Y(o) - Y(c))));
      }

      // Live price line + tag
      const yNow = Y(current);
      const prevClose = sc.candles[Math.max(0, Math.min(shown, N - 1))].o;
      const upNow = current >= prevClose;
      dashed(padL, yNow, right, yNow, upNow ? 'rgba(25,227,161,.55)' : 'rgba(255,92,122,.55)', [1, 3]);
      ctx.font = `600 10px ${MONO}`;
      const label = fmt(current);
      const tw = ctx.measureText(label).width + 10;
      ctx.fillStyle = upNow ? C.em : C.rose;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(right + 3, yNow - 8, tw, 16, 4); else ctx.rect(right + 3, yNow - 8, tw, 16);
      ctx.fill();
      ctx.fillStyle = '#05060a';
      ctx.fillText(label, right + 8, yNow + 0.5);
      ctx.globalAlpha = 1;
      return current;
    }

    function updateHeader(current) {
      if (!priceEl || !changeEl) return;
      const text = toPrice(current).toFixed(5);
      if (text === lastPrice) return;
      lastPrice = text;
      priceEl.textContent = text;
      const open = toPrice(sc.candles[0].o);
      const pct = ((toPrice(current) - open) / open) * 100;
      changeEl.textContent = `${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`;
      changeEl.classList.toggle('is-down', pct < 0);
    }

    function frame(now) {
      if (!sc) {
        sc = buildScenario();
        t0 = now;
        phase = '';
        reached = new Set();
      }
      const elapsed = now - t0;
      const progress = reduce ? N : Math.min(elapsed / CANDLE_MS, N);
      let alpha = 1;
      const end = N * CANDLE_MS + HOLD_MS;
      if (!reduce && elapsed > end) {
        alpha = 1 - (elapsed - end) / FADE_MS;
        if (alpha <= 0) { sc = null; return; }
      }
      let key = 'structure';
      for (const [at, k] of sc.phases) if (progress >= at) key = k;
      if (reduce) ['sweep', 'retest', 'entry', 'target'].forEach((k) => reached.add(k));
      setPhase(key, now);
      updateTyping(now);
      updateHeader(render(progress, alpha, now));
    }

    if ('ResizeObserver' in window) new ResizeObserver(() => { size = fitCanvas(canvas, ctx); }).observe(canvas);

    if (reduce) frame(performance.now());
    else loopWhileVisible(canvas, frame);

    // 3D tilt of the terminal following the pointer
    const scene = document.querySelector('[data-scene]');
    if (scene && terminal && finePointer && !reduce) {
      scene.addEventListener('pointermove', (e) => {
        const r = scene.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        terminal.style.setProperty('--ry', `${(-9 + px * 14).toFixed(2)}deg`);
        terminal.style.setProperty('--rx', `${(6 - py * 12).toFixed(2)}deg`);
      });
      scene.addEventListener('pointerleave', () => {
        terminal.style.removeProperty('--ry');
        terminal.style.removeProperty('--rx');
      });
    }
  }
})();

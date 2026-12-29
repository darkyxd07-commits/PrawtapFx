/* PRAWTAP FX · live forex sessions (in the visitor's local time) + network globe */
(() => {
  'use strict';

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  const SESSIONS = [
    { id: 'sydney', name: 'Sydney', tz: 'Australia/Sydney', open: 7, close: 16, lat: -33.87, lon: 151.21 },
    { id: 'tokyo', name: 'Tokyo', tz: 'Asia/Tokyo', open: 9, close: 18, lat: 35.68, lon: 139.69 },
    { id: 'london', name: 'London', tz: 'Europe/London', open: 8, close: 17, lat: 51.51, lon: -0.13 },
    { id: 'newyork', name: 'New York', tz: 'America/New_York', open: 8, close: 17, lat: 40.71, lon: -74.01 },
  ];
  const HOME = { name: 'India', lat: 19.08, lon: 72.88 };
  const DAY = 86400000;

  /* ---------- time-zone helpers (DST-safe, no libraries) ---------- */
  const fmtCache = {};
  function partsIn(tz, date) {
    fmtCache[tz] = fmtCache[tz] || new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', weekday: 'short' });
    const p = {};
    for (const { type, value } of fmtCache[tz].formatToParts(date)) p[type] = value;
    return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour % 24, min: +p.minute, s: +p.second, wd: p.weekday };
  }
  function offsetMs(tz, ts) {
    const p = partsIn(tz, new Date(ts));
    return Date.UTC(p.y, p.m - 1, p.d, p.h, p.min, p.s) - Math.floor(ts / 1000) * 1000;
  }
  function zonedTime(tz, y, m, d, h) {
    const guess = Date.UTC(y, m - 1, d, h, 0, 0);
    let ts = guess - offsetMs(tz, guess);
    const corrected = guess - offsetMs(tz, ts);
    if (corrected !== ts) ts = corrected;
    return ts;
  }
  const WEEKEND = new Set(['Sat', 'Sun']);

  /** All trading windows of a session from 2 days ago to 8 days ahead (weekdays only). */
  function windows(session, now) {
    const list = [];
    for (let k = -2; k <= 8; k += 1) {
      const p = partsIn(session.tz, new Date(now + k * DAY));
      if (WEEKEND.has(p.wd)) continue;
      const start = zonedTime(session.tz, p.y, p.m, p.d, session.open);
      const end = zonedTime(session.tz, p.y, p.m, p.d, session.close);
      if (!list.some((w) => w.start === start)) list.push({ start, end });
    }
    return list.sort((a, b) => a.start - b.start);
  }

  const timeFmt = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
  const dayFmt = new Intl.DateTimeFormat(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' });
  const fmtTime = (ts) => timeFmt.format(new Date(ts));
  const fmtDur = (ms) => {
    const m = Math.max(1, Math.round(ms / 60000));
    const h = Math.floor(m / 60);
    return h ? `${h}h ${String(m % 60).padStart(2, '0')}m` : `${m}m`;
  };

  function sessionState(session, now) {
    const list = windows(session, now);
    const current = list.find((w) => w.start <= now && now < w.end);
    const next = list.find((w) => w.start > now);
    const today = current || next;
    return { open: Boolean(current), current, next, today, list };
  }

  /* ---------- sessions panel ---------- */
  const panel = document.querySelector('[data-sessions]');
  const openNow = new Set();

  function renderPanel() {
    if (!panel) return;
    const now = Date.now();
    const local = new Date(now);
    panel.querySelector('[data-now]').textContent = fmtTime(now);
    const tzPart = new Intl.DateTimeFormat('en-IN', { timeZoneName: 'short' }).formatToParts(local).find((p) => p.type === 'timeZoneName');
    panel.querySelector('[data-tz]').textContent = tzPart ? tzPart.value : '';

    openNow.clear();
    const states = SESSIONS.map((s) => ({ s, st: sessionState(s, now) }));
    for (const { s, st } of states) {
      const row = panel.querySelector(`[data-session="${s.id}"]`);
      if (!row) continue;
      row.classList.toggle('is-open', st.open);
      if (st.open) openNow.add(s.id);
      const w = st.today;
      row.querySelector('[data-time]').textContent = w ? `${fmtTime(w.start)} – ${fmtTime(w.end)}` : '—';
      let status = '—';
      if (st.open) status = `Open · closes in ${fmtDur(st.current.end - now)}`;
      else if (st.next) status = st.next.start - now > DAY ? `Opens ${dayFmt.format(new Date(st.next.start))}` : `Opens in ${fmtDur(st.next.start - now)}`;
      row.querySelector('[data-status]').textContent = status;
    }

    const marketState = panel.querySelector('[data-market-state]');
    if (marketState) {
      const anyOpen = openNow.size > 0;
      marketState.textContent = anyOpen ? `${openNow.size} session${openNow.size > 1 ? 's' : ''} open` : 'Markets closed';
      marketState.classList.toggle('is-closed', !anyOpen);
    }

    // 24-hour timeline in local time
    const timeline = panel.querySelector('[data-timeline]');
    const rows = timeline.querySelector('.timeline__rows');
    const dayStart = new Date(local.getFullYear(), local.getMonth(), local.getDate()).getTime();
    const dayEnd = new Date(local.getFullYear(), local.getMonth(), local.getDate() + 1).getTime();
    const span = dayEnd - dayStart;
    const pct = (ts) => `${(((ts - dayStart) / span) * 100).toFixed(3)}%`;
    const segmentsFor = (st) => st.list
      .map((w) => ({ start: Math.max(w.start, dayStart), end: Math.min(w.end, dayEnd) }))
      .filter((w) => w.end > w.start);
    rows.replaceChildren(...states.map(({ s, st }) => {
      const row = document.createElement('div');
      row.className = `tl-row${st.open ? ' is-open' : ''}`;
      row.title = s.name;
      for (const seg of segmentsFor(st)) {
        const el = document.createElement('span');
        el.className = 'tl-seg';
        el.style.left = pct(seg.start);
        el.style.width = `${(((seg.end - seg.start) / span) * 100).toFixed(3)}%`;
        row.appendChild(el);
      }
      return row;
    }));
        const london = segmentsFor(states[2].st);
    const ny = segmentsFor(states[3].st);
    for (const a of london) {
      for (const b of ny) {
        const start = Math.max(a.start, b.start);
        const end = Math.min(a.end, b.end);
        if (end <= start) continue;
        const el = document.createElement('span');
        el.className = 'tl-overlap';
        el.style.left = pct(start);
        el.style.width = `${(((end - start) / span) * 100).toFixed(3)}%`;
        rows.appendChild(el);
      }
    }
    timeline.querySelector('[data-now-line]').style.left = pct(now);
  }

  if (panel) {
    renderPanel();
    setInterval(renderPanel, 20000);
  }

  /* ---------- network globe ---------- */
  const canvas = document.querySelector('[data-globe]');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const RAD = Math.PI / 180;
  const TILT = 0.38;
  let size = 0;
  let points = [];

  function resize() {
    const r = canvas.getBoundingClientRect();
    size = Math.max(1, Math.min(r.width, r.height));
    canvas.width = Math.round(r.width * DPR);
    canvas.height = Math.round(r.height * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const n = size < 380 ? 650 : 1100;
    const golden = Math.PI * (3 - Math.sqrt(5));
    points = Array.from({ length: n }, (_, i) => {
      const y = 1 - (i / (n - 1)) * 2;
      const r0 = Math.sqrt(1 - y * y);
      const t = golden * i;
      return [Math.cos(t) * r0, y, Math.sin(t) * r0];
    });
  }

  function project([x, y, z], rot) {
    const cr = Math.cos(rot);
    const sr = Math.sin(rot);
    const x1 = x * cr + z * sr;
    const z1 = -x * sr + z * cr;
    const y2 = y * Math.cos(TILT) - z1 * Math.sin(TILT);
    const z2 = y * Math.sin(TILT) + z1 * Math.cos(TILT);
    return [x1, y2, z2];
  }
  const fromLatLon = (lat, lon, r = 1) => {
    const phi = lat * RAD;
    const lam = lon * RAD;
    return [Math.cos(phi) * Math.sin(lam) * r, Math.sin(phi) * r, Math.cos(phi) * Math.cos(lam) * r];
  };
  function slerp(a, b, t) {
    const dot = Math.min(1, Math.max(-1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
    const om = Math.acos(dot);
    if (om < 1e-6) return a;
    const s1 = Math.sin((1 - t) * om) / Math.sin(om);
    const s2 = Math.sin(t * om) / Math.sin(om);
    return [a[0] * s1 + b[0] * s2, a[1] * s1 + b[1] * s2, a[2] * s1 + b[2] * s2];
  }

  const home = fromLatLon(HOME.lat, HOME.lon);
  const cities = SESSIONS.map((s) => ({ ...s, v: fromLatLon(s.lat, s.lon) }));

  function draw(now) {
    const W = canvas.width / DPR;
    const H = canvas.height / DPR;
    const cx = W / 2;
    const cy = H / 2;
    const R = size * 0.4;
    // Rotate so India faces the viewer, then drift slowly.
    const rot = -HOME.lon * RAD + Math.sin(now / 9000) * 0.9;
    ctx.clearRect(0, 0, W, H);

    const g = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.35, R * 0.1, cx, cy, R * 1.05);
    g.addColorStop(0, 'rgba(242,196,100,.07)');
    g.addColorStop(0.7, 'rgba(14,17,26,.6)');
    g.addColorStop(1, 'rgba(5,6,10,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 1.02, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(242,196,100,.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.stroke();

    // Latitude / longitude lines (front hemisphere only)
    ctx.lineWidth = 0.7;
    ctx.strokeStyle = 'rgba(242,196,100,.13)';
    const strokePath = (fn) => {
      ctx.beginPath();
      let on = false;
      for (let i = 0; i <= 72; i += 1) {
        const [x, y, z] = project(fn(i / 72), rot);
        if (z < 0) { on = false; continue; }
        if (!on) { ctx.moveTo(cx + x * R, cy - y * R); on = true; } else ctx.lineTo(cx + x * R, cy - y * R);
      }
      ctx.stroke();
    };
    for (let lat = -60; lat <= 60; lat += 30) strokePath((t) => fromLatLon(lat, t * 360 - 180));
    for (let lon = -180; lon < 180; lon += 30) strokePath((t) => fromLatLon(t * 180 - 90, lon));

    for (const p of points) {
      const [x, y, z] = project(p, rot);
      if (z < -0.15) continue;
      const depth = (z + 1) / 2;
      ctx.fillStyle = z > 0 ? `rgba(242,214,150,${(0.12 + depth * 0.55).toFixed(3)})` : 'rgba(242,214,150,.05)';
      const s = 0.6 + depth * 1.1;
      ctx.fillRect(cx + x * R - s / 2, cy - y * R - s / 2, s, s);
    }

    // Arcs from India to each session city, with travelling pulses
    cities.forEach((c, idx) => {
      const isOpen = openNow.has(c.id);
      const steps = 48;
      ctx.lineWidth = isOpen ? 1.6 : 1;
      ctx.strokeStyle = isOpen ? 'rgba(25,227,161,.75)' : 'rgba(242,196,100,.35)';
      ctx.beginPath();
      let drawing = false;
      for (let i = 0; i <= steps; i += 1) {
        const t = i / steps;
        const lift = 1 + Math.sin(Math.PI * t) * 0.22;
        const surface = slerp(home, c.v, t);
        if (project(surface, rot)[2] < 0) { drawing = false; continue; }
        const [x, y] = project(surface.map((n) => n * lift), rot);
        const px = cx + x * R;
        const py = cy - y * R;
        if (!drawing) { ctx.moveTo(px, py); drawing = true; } else ctx.lineTo(px, py);
      }
      ctx.stroke();
      const tp = ((now / 2600) + idx * 0.25) % 1;
      const lift = 1 + Math.sin(Math.PI * tp) * 0.22;
      const pulseSurface = slerp(home, c.v, tp);
      const [px, py] = project(pulseSurface.map((n) => n * lift), rot);
      if (project(pulseSurface, rot)[2] >= 0) {
        ctx.fillStyle = isOpen ? '#7dffd2' : '#ffe3a3';
        ctx.beginPath();
        ctx.arc(cx + px * R, cy - py * R, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    });

    // City markers + labels
    ctx.font = '600 11px "JetBrains Mono", ui-monospace, Menlo, monospace';
    ctx.textBaseline = 'middle';
    const markers = [...cities.map((c) => ({ name: c.name, v: c.v, open: openNow.has(c.id) })), { name: HOME.name, v: home, home: true }];
    for (const m of markers) {
      const [x, y, z] = project(m.v, rot);
      if (z < 0) continue;
      const px = cx + x * R;
      const py = cy - y * R;
      const color = m.home ? '#f2c464' : m.open ? '#19e3a1' : 'rgba(242,196,100,.7)';
      const pulse = 4 + ((now / 400) % 6);
      ctx.strokeStyle = color;
      ctx.globalAlpha = Math.max(0, 1 - (pulse - 4) / 6) * 0.8;
      ctx.beginPath();
      ctx.arc(px, py, pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(px, py, m.home ? 4 : 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = m.home ? '#fff1c4' : '#e6e9ef';
      ctx.fillText(m.home ? `${m.name} · You` : m.name, px + 9, py);
    }
  }

  resize();
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
  if (reduce) {
    draw(0);
    return;
  }
  let raf = 0;
  let visible = false;
  const tick = (now) => { draw(now); raf = requestAnimationFrame(tick); };
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !raf) raf = requestAnimationFrame(tick);
    if (!visible) { cancelAnimationFrame(raf); raf = 0; }
  }).observe(canvas);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else if (visible && !raf) raf = requestAnimationFrame(tick);
  });
})();

'use strict';

// Server-rendered SVG chart illustrations (deterministic, no images needed).

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Price path (0 = bottom, 1 = top): downtrend → equal lows → liquidity sweep →
// impulsive break of structure → retest of the order block → continuation.
const SCENARIO = [
  [0, 0.62], [3, 0.55], [5, 0.58], [9, 0.4], [10, 0.37], [11, 0.41], [12, 0.39], [13, 0.37],
  [14, 0.4], [15, 0.41], [16, 0.385], [17, 0.47], [18, 0.55], [19, 0.61], [20, 0.66], [21, 0.7],
  [22, 0.66], [24, 0.58], [26, 0.47], [27, 0.445], [28, 0.5], [30, 0.58], [33, 0.66], [36, 0.74],
  [39, 0.84], [43, 0.92],
];

function targetAt(i) {
  for (let k = 0; k < SCENARIO.length - 1; k += 1) {
    const [i0, v0] = SCENARIO[k];
    const [i1, v1] = SCENARIO[k + 1];
    if (i >= i0 && i <= i1) return v0 + ((v1 - v0) * (i - i0)) / (i1 - i0);
  }
  return SCENARIO[SCENARIO.length - 1][1];
}

function scenarioCandles(seed = 7, count = 44) {
  const rand = mulberry32(seed);
  const candles = [];
  let prev = targetAt(0) + 0.01;
  for (let i = 0; i < count; i += 1) {
    const o = prev;
    const c = targetAt(i) + (rand() - 0.5) * 0.025;
    let h = Math.max(o, c) + rand() * 0.022 + 0.004;
    let l = Math.min(o, c) - rand() * 0.022 - 0.004;
    if (i === 10 || i === 13) l = 0.352; // equal lows (sell-side liquidity)
    if (i === 15) l = 0.29; // sweep below the equal lows
    if (i === 5) h = Math.max(h, 0.605); // swing high later broken (BOS)
    candles.push({ o, h, l, c });
    prev = c;
  }
  return candles;
}

const f = (n) => Math.round(n * 10) / 10;

/** Lesson-player chart for the "Inside the program" mockup. */
function lessonChartSvg() {
  const W = 640;
  const H = 300;
  const padT = 18;
  const padB = 22;
  const candles = scenarioCandles(11, 44);
  const step = W / (candles.length + 2);
  const bw = step * 0.56;
  const y = (v) => padT + (1 - v) * (H - padT - padB);
  const x = (i) => step * (i + 1);

  const grid = [0.2, 0.4, 0.6, 0.8]
    .map((g) => `<line x1="0" x2="${W}" y1="${f(y(g))}" y2="${f(y(g))}" class="g"/>`)
    .join('');
  const ob = candles[16];
  const obTop = y(Math.max(ob.o, ob.h - 0.005));
  const obBot = y(ob.l);
  const fvgTop = y(candles[19].l);
  const fvgBot = y(candles[17].h);
  const bos = y(0.605);
  const liq = y(0.352);
  const zones =
    `<rect x="${f(x(16) - bw)}" y="${f(obTop)}" width="${f(W - x(16) + bw)}" height="${f(obBot - obTop)}" class="ob"/>` +
    (fvgBot > fvgTop ? `<rect x="${f(x(18) - bw / 2)}" y="${f(fvgTop)}" width="${f(step * 7)}" height="${f(fvgBot - fvgTop)}" class="fvg"/>` : '') +
    `<line x1="${f(x(5))}" x2="${f(x(19))}" y1="${f(bos)}" y2="${f(bos)}" class="bos"/>` +
    `<line x1="${f(x(9))}" x2="${f(x(16))}" y1="${f(liq)}" y2="${f(liq)}" class="liq"/>`;

  const bodies = candles
    .map((k, i) => {
      const up = k.c >= k.o;
      const top = y(Math.max(k.o, k.c));
      const h = Math.max(1.5, y(Math.min(k.o, k.c)) - top);
      const cx = x(i);
      return `<g class="${up ? 'u' : 'd'}"><line x1="${f(cx)}" x2="${f(cx)}" y1="${f(y(k.h))}" y2="${f(y(k.l))}"/><rect x="${f(cx - bw / 2)}" y="${f(top)}" width="${f(bw)}" height="${f(h)}" rx="1"/></g>`;
    })
    .join('');

  const labels =
    `<text x="${f(x(11))}" y="${f(bos - 7)}" class="t">BOS</text>` +
    `<text x="${f(x(9))}" y="${f(liq + 16)}" class="t t--liq">$$$ Liquidity</text>` +
    `<text x="${f(W - 110)}" y="${f(obTop - 7)}" class="t t--ob">Order Block</text>` +
    (fvgBot > fvgTop ? `<text x="${f(x(19) + 6)}" y="${f((fvgTop + fvgBot) / 2 + 4)}" class="t t--fvg">FVG</text>` : '') +
    `<circle cx="${f(x(15))}" cy="${f(y(0.29))}" r="5" class="sweep"/>`;

  return `<svg class="chart-art" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${grid}${zones}${bodies}${labels}</svg>`;
}

/** Compact Smart Money Concepts illustration for the features grid. */
function smcCardSvg() {
  const W = 420;
  const H = 210;
  const candles = scenarioCandles(5, 32);
  const step = W / (candles.length + 1);
  const bw = step * 0.55;
  const y = (v) => 10 + (1 - v) * (H - 20) * 1.08 - 4;
  const x = (i) => step * (i + 0.8);
  const ob = candles[16];
  const zone = `<rect x="${f(x(16) - bw)}" y="${f(y(Math.max(ob.o, ob.c) + 0.01))}" width="${f(W - x(16) + bw)}" height="${f(y(ob.l) - y(Math.max(ob.o, ob.c) + 0.01))}" class="ob"/>`;
  const liq = `<line x1="${f(x(9))}" x2="${f(x(16))}" y1="${f(y(0.352))}" y2="${f(y(0.352))}" class="liq"/>`;
  const bos = `<line x1="${f(x(5))}" x2="${f(x(19))}" y1="${f(y(0.605))}" y2="${f(y(0.605))}" class="bos"/>`;
  const bodies = candles
    .map((k, i) => {
      const up = k.c >= k.o;
      const top = y(Math.max(k.o, k.c));
      const h = Math.max(1.5, y(Math.min(k.o, k.c)) - top);
      return `<g class="${up ? 'u' : 'd'}" style="--i:${i}"><line x1="${f(x(i))}" x2="${f(x(i))}" y1="${f(y(k.h))}" y2="${f(y(k.l))}"/><rect x="${f(x(i) - bw / 2)}" y="${f(top)}" width="${f(bw)}" height="${f(h)}" rx="1"/></g>`;
    })
    .join('');
  const labels =
    `<text x="${f(x(10))}" y="${f(y(0.605) - 6)}" class="t">BOS</text>` +
    `<text x="${W - 6}" y="${f(y(ob.l) + 15)}" text-anchor="end" class="t t--ob">Order Block</text>` +
    `<circle cx="${f(x(15))}" cy="${f(y(0.29))}" r="4.5" class="sweep"/>`;
  return `<svg class="chart-art chart-art--smc" viewBox="0 0 ${W} ${H}" aria-hidden="true">${zone}${liq}${bos}${bodies}${labels}</svg>`;
}

module.exports = { lessonChartSvg, smcCardSvg, scenarioCandles };

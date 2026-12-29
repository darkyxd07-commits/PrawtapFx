'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { icon } = require('./icons');
const { formatDuration } = require('./config');
const { lessonChartSvg, smcCardSvg } = require('./art');

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (ch) => ESCAPES[ch]);

const PAGES = {
  '/': { view: 'index', title: '{brand} | Master Forex with Prawtap', description: 'Master Forex with Prawtap: a complete, step-by-step forex trading course covering price action, Smart Money Concepts, risk management and trading psychology. Lifetime access.' },
  '/thank-you': { view: 'thank-you', title: 'Enrollment confirmed | {brand}', description: 'Your enrollment in Master Forex with Prawtap.', robots: 'noindex' },
  '/contact': { view: 'contact', title: 'Contact Us | {brand}', description: 'Get in touch with the Prawtap FX team by email, phone or WhatsApp.' },
  '/terms': { view: 'terms', title: 'Terms & Conditions | {brand}', description: 'Terms and conditions for using the Prawtap FX website and course.' },
  '/privacy': { view: 'privacy', title: 'Privacy Policy | {brand}', description: 'How Prawtap FX collects, uses and protects your personal data.' },
  '/refund-policy': { view: 'refund-policy', title: 'Cancellation & Refund Policy | {brand}', description: 'Cancellation and refund policy for Master Forex with Prawtap.' },
  '/shipping-policy': { view: 'shipping-policy', title: 'Shipping & Delivery Policy | {brand}', description: 'How and when you receive access to Master Forex with Prawtap.' },
  '/disclaimer': { view: 'disclaimer', title: 'Risk Disclaimer | {brand}', description: 'Important risk disclosure for forex trading education provided by Prawtap FX.' },
};
const NOT_FOUND_PAGE = { view: '404', title: 'Page not found | {brand}', description: 'This page does not exist.', robots: 'noindex' };

/* ---------- tiny template engine: {{> partial}}, {{{raw}}}, {{escaped}} ---------- */

function lookup(ctx, keyPath) {
  return keyPath.split('.').reduce((obj, key) => (obj == null ? undefined : obj[key]), ctx);
}

function renderTemplate(template, ctx, partials, onMissing) {
  let out = template;
  for (let depth = 0; depth < 3 && out.includes('{{>'); depth += 1) {
    out = out.replace(/\{\{>\s*([\w-]+)\s*\}\}/g, (_, name) => {
      if (!(name in partials)) onMissing?.(`partial "${name}"`);
      return partials[name] ?? '';
    });
  }
  const resolve = (keyPath) => {
    const value = lookup(ctx, keyPath);
    if (value === undefined) onMissing?.(`value "${keyPath}"`);
    return value ?? '';
  };
  out = out.replace(/\{\{\{\s*([\w.]+)\s*\}\}\}/g, (_, keyPath) => String(resolve(keyPath)));
  out = out.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, keyPath) => esc(resolve(keyPath)));
  return out;
}

function loadViews(viewsDir) {
  const read = (dir) =>
    Object.fromEntries(
      fs
        .readdirSync(dir)
        .filter((f) => f.endsWith('.html'))
        .map((f) => [path.basename(f, '.html'), fs.readFileSync(path.join(dir, f), 'utf8')]),
    );
  return { pages: read(viewsDir), partials: read(path.join(viewsDir, 'partials')) };
}

/** Short content hash of CSS/JS so browsers fetch fresh files after every change. */
function computeAssetVersion(publicDir) {
  const hash = crypto.createHash('sha1');
  for (const sub of ['css', 'js']) {
    const dir = path.join(publicDir, sub);
    if (!fs.existsSync(dir)) continue;
    for (const file of fs.readdirSync(dir).sort()) hash.update(fs.readFileSync(path.join(dir, file)));
  }
  return hash.digest('hex').slice(0, 10);
}

/* ---------- section builders ---------- */

const initials = (name) =>
  String(name)
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

function curriculumHtml(curriculum) {
  return curriculum
    .map((mod, i) => {
      const minutes = mod.lessons.reduce((sum, l) => sum + Number(l[1] || 0), 0);
      const num = String(i + 1).padStart(2, '0');
      const lessons = mod.lessons
        .map(
          ([title, mins], j) =>
            `<li class="lesson"><span class="lesson__idx">${num}.${j + 1}</span>${icon.playCircle}` +
            `<span class="lesson__title">${esc(title)}</span><span class="lesson__time">${esc(formatDuration(Number(mins || 0)))}</span></li>`,
        )
        .join('');
      const open = i === 0;
      return (
        `<div class="module${open ? ' is-open' : ''}" data-accordion-item>` +
        `<h3 class="module__h"><button class="module__head" type="button" aria-expanded="${open}" aria-controls="module-${i + 1}" id="module-btn-${i + 1}">` +
        `<span class="module__num">${num}</span>` +
        `<span class="module__text"><span class="module__title">${esc(mod.title)}</span><span class="module__summary">${esc(mod.summary)}</span></span>` +
        `<span class="module__meta">${mod.lessons.length} lessons<br><b>${esc(formatDuration(minutes))}</b></span>` +
        `<span class="module__toggle" aria-hidden="true"></span></button></h3>` +
        `<div class="module__body" id="module-${i + 1}" role="region" aria-labelledby="module-btn-${i + 1}"${open ? '' : ' hidden'}>` +
        `<ul class="lessons">${lessons}</ul></div></div>`
      );
    })
    .join('');
}

function listHtml(items, iconName, fill) {
  return items.map((t) => `<li>${icon[iconName]}<span>${esc(fill(t))}</span></li>`).join('');
}

function testimonialCard(t) {
  return (
    `<figure class="review"><div class="review__stars" aria-label="5 out of 5 stars">${icon.star.repeat(5)}</div>` +
    `<blockquote>${esc(t.text)}</blockquote>` +
    `<figcaption><span class="review__avatar" aria-hidden="true">${esc(initials(t.name))}</span>` +
    `<span><b>${esc(t.name)}</b><small>${esc(t.city)} · Student</small></span></figcaption></figure>`
  );
}

function testimonialRows(testimonials) {
  const rowA = testimonials.filter((_, i) => i % 2 === 0);
  const rowB = testimonials.filter((_, i) => i % 2 === 1);
  const row = (items, reverse) =>
    items.length
      ? `<div class="marquee${reverse ? ' marquee--reverse' : ''}" data-marquee><div class="marquee__track">${items.map(testimonialCard).join('')}</div></div>`
      : '';
  return row(rowA, false) + row(rowB.length ? rowB : rowA, true);
}

function faqsHtml(faqs, fill) {
  return faqs
    .map(
      (f, i) =>
        `<div class="faq" data-accordion-item><h3 class="faq__h"><button class="faq__q" type="button" aria-expanded="false" aria-controls="faq-${i + 1}" id="faq-btn-${i + 1}">` +
        `<span>${esc(fill(f.q))}</span><span class="faq__icon" aria-hidden="true"></span></button></h3>` +
        `<div class="faq__a" id="faq-${i + 1}" role="region" aria-labelledby="faq-btn-${i + 1}" hidden><p>${esc(fill(f.a))}</p></div></div>`,
    )
    .join('');
}

function socialLinksHtml(social) {
  const items = [
    ['instagram', 'Instagram', icon.instagram],
    ['youtube', 'YouTube', icon.youtube],
    ['telegram', 'Telegram', icon.telegram],
    ['x', 'X (Twitter)', icon.xSocial],
  ];
  return items
    .filter(([key]) => social?.[key])
    .map(([key, label, svg]) => `<a class="social" href="${esc(social[key])}" target="_blank" rel="noopener noreferrer" aria-label="${label}">${svg}</a>`)
    .join('');
}

function tickerHtml(enabled) {
  if (!enabled) return '';
  const widgetConfig = {
    symbols: [
      { proName: 'FX:EURUSD', title: 'EUR/USD' },
      { proName: 'FX:GBPUSD', title: 'GBP/USD' },
      { proName: 'FX:USDJPY', title: 'USD/JPY' },
      { proName: 'OANDA:XAUUSD', title: 'Gold' },
      { proName: 'FX_IDC:USDINR', title: 'USD/INR' },
      { proName: 'FX:AUDUSD', title: 'AUD/USD' },
      { proName: 'FX:USDCAD', title: 'USD/CAD' },
      { proName: 'TVC:DXY', title: 'Dollar Index' },
    ],
    showSymbolLogo: true,
    isTransparent: true,
    displayMode: 'adaptive',
    colorTheme: 'dark',
    locale: 'en',
  };
  return (
    `<section class="ticker" aria-label="Live market prices" data-ticker>` +
    `<div class="tradingview-widget-container"><div class="tradingview-widget-container__widget"></div>` +
    `<script type="text/javascript" src="https://s3.tradingview.com/external-embedding/embed-widget-ticker-tape.js" async>${JSON.stringify(widgetConfig)}</script></div>` +
    `<div class="ticker__fallback" aria-hidden="true"><div class="marquee__track">` +
    ['EUR/USD', 'GBP/USD', 'USD/JPY', 'XAU/USD', 'USD/INR', 'AUD/USD', 'USD/CAD', 'DXY']
      .concat(['EUR/USD', 'GBP/USD', 'USD/JPY', 'XAU/USD', 'USD/INR', 'AUD/USD', 'USD/CAD', 'DXY'])
      .map((s) => `<span>${s}</span>`)
      .join('') +
    `</div></div></section>`
  );
}

function jsonLd(config) {
  const { site, course, siteUrl } = config;
  const data = [
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: site.brand.name,
      url: siteUrl,
      logo: `${siteUrl}/assets/logo/prawtap-mark-512.png`,
      email: site.contact.email,
      sameAs: Object.values(site.social || {}).filter((u) => u && !/^https?:\/\/[^/]+\/?$/.test(u)),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'Course',
      name: course.name,
      description: 'A complete, step-by-step forex trading program: price action, Smart Money Concepts, risk management and trading psychology.',
      provider: { '@type': 'Organization', name: site.brand.name, sameAs: siteUrl },
      inLanguage: ['hi', 'en'],
      offers: { '@type': 'Offer', category: 'Paid', price: course.price, priceCurrency: 'INR', url: `${siteUrl}/#pricing`, availability: 'https://schema.org/InStock' },
      hasCourseInstance: { '@type': 'CourseInstance', courseMode: 'Online', courseWorkload: `PT${Math.round(course.totalMinutes / 60)}H` },
    },
  ];
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
}

/* ---------- context ---------- */

function buildContext(config, page, assetVersion) {
  const { site, course, siteUrl } = config;
  const fill = config.fill;
  const brandName = site.brand.name;
  const wa = config.whatsappDigits;
  const waText = (text) => `https://wa.me/${wa}?text=${encodeURIComponent(text)}`;
  const proof = site.socialProof || {};
  const proofHtml =
    proof.rating || proof.students
      ? `<div class="proof"><div class="proof__avatars" aria-hidden="true">${(site.testimonials || [])
          .slice(0, 4)
          .map((t) => `<span>${esc(initials(t.name))}</span>`)
          .join('')}</div><div class="proof__text">` +
        (proof.rating ? `<span class="proof__stars">${icon.star.repeat(5)}</span><b>${esc(proof.rating)}</b> rating` : '') +
        (proof.students ? `<span class="proof__sep"></span><b>${esc(proof.students)}</b> students` : '') +
        `</div></div>`
      : '';

  const previewUrl = (site.course.previewVideoUrl || '').trim();
  const previewButton = previewUrl
    ? `<button class="btn btn--glass" type="button" data-video-open="${esc(previewUrl)}"><span class="btn__play">${icon.play}</span>Watch Preview</button>`
    : `<a class="btn btn--glass" href="#curriculum">Explore Curriculum ${icon.arrowRight}</a>`;

  return {
    page: {
      title: page.title.replace('{brand}', brandName),
      description: page.description,
      canonical: `${siteUrl}${page.path === '/' ? '/' : page.path}`,
      robots: page.robots || 'index, follow',
      bodyClass: `page-${page.view}`,
    },
    siteUrl,
    siteHost: siteUrl.replace(/^https?:\/\//, '').replace(/^www\./, ''),
    year: new Date().getFullYear(),
    v: assetVersion,
    brand: site.brand,
    contact: {
      ...site.contact,
      phoneHref: `tel:${String(site.contact.phone).replace(/[^\d+]/g, '')}`,
      emailHref: `mailto:${site.contact.email}`,
      whatsappUrl: waText(`Hi ${brandName}, I have a question about ${course.name}.`),
      whatsappEnrollUrl: waText(`Hi ${brandName}, I want to enroll in ${course.name}.`),
    },
    course: {
      ...course,
      language: site.course.language,
      level: site.course.level,
      refundDays: site.course.refundDays,
      deliveryNote: site.course.deliveryNote,
    },
    mentor: site.mentor,
    legal: site.legal || {},
    payment: { mode: config.payments.mode },
    icon,
    html: {
      curriculum: curriculumHtml(site.curriculum),
      inclusions: listHtml(site.inclusions || [], 'check', fill),
      bonuses: listHtml(site.bonuses || [], 'gift', fill),
      testimonials: testimonialRows(site.testimonials || []),
      faqs: faqsHtml(site.faqs || [], fill),
      mentorBio: (site.mentor.bio || []).map((p) => `<p>${esc(p)}</p>`).join(''),
      mentorStats: (site.mentor.stats || [])
        .map((s) => `<div class="mstat"><b>${esc(s.value)}</b><span>${esc(s.label)}</span></div>`)
        .join(''),
      social: socialLinksHtml(site.social),
      proof: proofHtml,
      previewButton,
      ticker: tickerHtml(site.features?.marketTicker !== false),
      mrp: course.hasDiscount
        ? `<s class="price__mrp">${esc(course.mrpLabel)}</s><span class="price__save">Save ${course.discountPct}%</span>`
        : '',
      mrpSmall: course.hasDiscount ? `<s>${esc(course.mrpLabel)}</s>` : '',
      liveBars: Array.from({ length: 26 }, (_, i) => {
        const h = 22 + Math.round(60 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.45)));
        return `<i style="--h:${h}%;--d:${(-i * 0.13).toFixed(2)}s"></i>`;
      }).join(''),
      jsonLd: page.view === 'index' ? jsonLd(config) : '',
      lessonChart: page.view === 'index' ? lessonChartSvg() : '',
      smcChart: page.view === 'index' ? smcCardSvg() : '',
    },
  };
}

/** Renders a page view to HTML. Returns null for unknown views. */
function createRenderer({ viewsDir, publicDir, getConfig, cache, log = console }) {
  let views = null;
  let assetVersion = null;
  const rendered = new Map();

  function render(routePath) {
    const page = PAGES[routePath] ? { ...PAGES[routePath], path: routePath } : { ...NOT_FOUND_PAGE, path: routePath };
    const cacheKey = page.view;
    if (cache && rendered.has(cacheKey)) return { html: rendered.get(cacheKey), status: PAGES[routePath] ? 200 : 404 };

    if (!cache || !views) {
      views = loadViews(viewsDir);
      assetVersion = computeAssetVersion(publicDir);
    }
    const config = getConfig();
    const ctx = buildContext(config, page, assetVersion);
    const html = renderTemplate(views.pages[page.view], ctx, views.partials, (what) =>
      log.warn(`[render] ${page.view}: missing ${what}`),
    );
    if (cache) rendered.set(cacheKey, html);
    return { html, status: PAGES[routePath] ? 200 : 404 };
  }

  return { render, routes: Object.keys(PAGES) };
}

module.exports = { createRenderer, renderTemplate, esc, PAGES };

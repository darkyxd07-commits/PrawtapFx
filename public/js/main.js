/* PRAWTAP FX · shared UI behaviour */
(() => {
  'use strict';

  const root = document.documentElement;
  root.classList.add('js');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

  /* ---------- Preloader & hero entrance ---------- */
  const preloader = $('[data-preloader]');
  let loaded = false;
  const finishLoading = () => {
    if (loaded) return;
    loaded = true;
    root.classList.add('is-loaded');
    if (preloader) {
      preloader.classList.add('is-done');
      setTimeout(() => preloader.remove(), 900);
    }
  };
  if (preloader) {
    let seen = false;
    try {
      seen = sessionStorage.getItem('pfx-intro') === '1';
      sessionStorage.setItem('pfx-intro', '1');
    } catch { /* storage blocked */ }
    if (seen || reduceMotion) preloader.style.display = 'none';
    const minTime = seen || reduceMotion ? 0 : 1800;
    const started = performance.now();
    const fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    Promise.race([fontsReady, new Promise((r) => setTimeout(r, 2200))]).then(() => {
      setTimeout(finishLoading, Math.max(0, minTime - (performance.now() - started)));
    });
    setTimeout(finishLoading, 2800);
  } else {
    requestAnimationFrame(() => requestAnimationFrame(finishLoading));
  }

  /* ---------- Scroll-driven UI ---------- */
  const header = $('[data-header]');
  const progress = $('[data-progress]');
  const sticky = $('[data-sticky-cta]');
  const hero = $('.hero');
  const mock = $('[data-mock] .mock');
  const steps = $('[data-steps]');
  const stepsLine = $('[data-steps-progress]');
  let pricingVisible = false;

  const pricing = $('#pricing');
  if (pricing && 'IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      pricingVisible = entry.isIntersecting;
      onScroll();
    }, { threshold: 0.15 }).observe(pricing);
  }

  function onScroll() {
    const y = window.scrollY;
    const vh = window.innerHeight;
    header?.classList.toggle('is-scrolled', y > 24);
    if (progress) {
      const max = document.documentElement.scrollHeight - vh;
      progress.style.transform = `scaleX(${max > 0 ? clamp(y / max, 0, 1) : 0})`;
    }
    if (sticky) {
      const show = y > (hero ? hero.offsetHeight * 0.75 : 500) && !pricingVisible;
      sticky.classList.toggle('is-visible', show);
      document.body.classList.toggle('has-sticky-cta', show);
    }
    if (mock && !reduceMotion) {
      const r = mock.getBoundingClientRect();
      const p = clamp((vh - r.top) / (vh * 0.75), 0, 1);
      mock.style.setProperty('--mock-rx', `${(16 * (1 - p)).toFixed(2)}deg`);
      mock.style.setProperty('--mock-s', (0.94 + 0.06 * p).toFixed(3));
    }
    if (steps && stepsLine) {
      const r = steps.getBoundingClientRect();
      stepsLine.style.setProperty('--p', clamp((vh * 0.8 - r.top) / (r.height + vh * 0.2), 0, 1).toFixed(3));
    }
  }
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { onScroll(); ticking = false; });
  }, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  onScroll();

  /* ---------- Active nav link ---------- */
  const navLinks = $$('.nav a[href^="/#"]');
  const sectionsById = navLinks.map((a) => document.getElementById(a.getAttribute('href').slice(2))).filter(Boolean);
  if (sectionsById.length && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        navLinks.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === `/#${entry.target.id}`));
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    sectionsById.forEach((s) => io.observe(s));
  }

  /* ---------- Mobile menu ---------- */
  const menuBtn = $('[data-menu-toggle]');
  const menu = $('[data-mobile-menu]');
  function setMenu(open) {
    if (!menuBtn || !menu) return;
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    document.body.classList.toggle('is-locked', open);
    if (open) {
      menu.hidden = false;
      requestAnimationFrame(() => menu.classList.add('is-open'));
    } else {
      menu.classList.remove('is-open');
      setTimeout(() => { if (!menu.classList.contains('is-open')) menu.hidden = true; }, 300);
    }
  }
  menuBtn?.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));
  menu?.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menuBtn?.getAttribute('aria-expanded') === 'true') setMenu(false);
  });

  /* ---------- Reveal on scroll (with sibling stagger) ---------- */
  const revealEls = $$('[data-reveal]');
  revealEls.forEach((el) => {
    const siblings = Array.from(el.parentElement?.children || []).filter((c) => c.hasAttribute('data-reveal'));
    const index = siblings.indexOf(el);
    if (index > 0) el.style.setProperty('--delay', `${Math.min(index * 0.07, 0.42)}s`);
  });
  if ('IntersectionObserver' in window && !reduceMotion) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        io.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    revealEls.forEach((el) => io.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-in'));
  }

  /* ---------- Count-up numbers ---------- */
  const counters = $$('[data-count]');
  const runCounter = (el) => {
    const target = parseFloat(el.dataset.count);
    if (!Number.isFinite(target)) return;
    const decimals = Number(el.dataset.decimals || 0);
    const suffix = el.dataset.suffix || '';
    const duration = 1600;
    const start = performance.now();
    const frame = (now) => {
      const t = clamp((now - start) / duration, 0, 1);
      const eased = 1 - Math.pow(1 - t, 4);
      el.textContent = (target * eased).toFixed(decimals) + suffix;
      if (t < 1) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  };
  if ('IntersectionObserver' in window && !reduceMotion) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        runCounter(entry.target);
        io.unobserve(entry.target);
      });
    }, { threshold: 0.6 });
    counters.forEach((el) => io.observe(el));
  }

  /* ---------- Pointer effects: spotlight, magnetic buttons, cursor glow ---------- */
  document.addEventListener('pointermove', (e) => {
    const card = e.target.closest?.('.spot');
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${e.clientX - r.left}px`);
    card.style.setProperty('--my', `${e.clientY - r.top}px`);
  }, { passive: true });

  if (finePointer && !reduceMotion) {
    $$('[data-magnetic]').forEach((btn) => {
      btn.addEventListener('pointermove', (e) => {
        const r = btn.getBoundingClientRect();
        const x = (e.clientX - r.left - r.width / 2) * 0.18;
        const y = (e.clientY - r.top - r.height / 2) * 0.3;
        btn.style.transform = `translate(${x}px, ${y}px)`;
      });
      btn.addEventListener('pointerleave', () => { btn.style.transform = ''; });
    });

    const glow = document.createElement('div');
    glow.className = 'cursor-glow';
    glow.setAttribute('aria-hidden', 'true');
    document.body.appendChild(glow);
    let gx = -999; let gy = -999; let pending = false;
    window.addEventListener('pointermove', (e) => {
      gx = e.clientX; gy = e.clientY;
      if (pending) return;
      pending = true;
      requestAnimationFrame(() => {
        glow.style.setProperty('--cx', `${gx}px`);
        glow.style.setProperty('--cy', `${gy}px`);
        pending = false;
      });
    }, { passive: true });
  }

  /* ---------- Accordions (curriculum + FAQ) ---------- */
  function setItem(item, open) {
    const btn = item.querySelector('button[aria-controls]');
    const panel = btn && document.getElementById(btn.getAttribute('aria-controls'));
    if (!panel || (btn.getAttribute('aria-expanded') === 'true') === open) return;
    btn.setAttribute('aria-expanded', String(open));
    item.classList.toggle('is-open', open);
    if (reduceMotion || !panel.animate) { panel.hidden = !open; return; }
    const cs = getComputedStyle(panel);
    if (open) {
      panel.hidden = false;
      const h = panel.scrollHeight;
      panel.animate(
        [{ height: '0px', paddingTop: '0px', paddingBottom: '0px', opacity: 0 }, { height: `${h}px`, paddingTop: cs.paddingTop, paddingBottom: cs.paddingBottom, opacity: 1 }],
        { duration: 420, easing: 'cubic-bezier(.16,1,.3,1)' },
      );
    } else {
      const h = panel.scrollHeight;
      const anim = panel.animate(
        [{ height: `${h}px`, paddingTop: cs.paddingTop, paddingBottom: cs.paddingBottom, opacity: 1 }, { height: '0px', paddingTop: '0px', paddingBottom: '0px', opacity: 0 }],
        { duration: 280, easing: 'ease' },
      );
      anim.onfinish = () => { if (btn.getAttribute('aria-expanded') === 'false') panel.hidden = true; };
    }
  }
  $$('[data-accordion]').forEach((acc) => {
    acc.addEventListener('click', (e) => {
      const btn = e.target.closest('button[aria-controls]');
      if (!btn || !acc.contains(btn)) return;
      const item = btn.closest('[data-accordion-item]');
      const willOpen = btn.getAttribute('aria-expanded') !== 'true';
      if (willOpen) $$('[data-accordion-item].is-open', acc).forEach((other) => other !== item && setItem(other, false));
      setItem(item, willOpen);
    });
  });

  /* ---------- Seamless marquees ---------- */
  function setupMarquee(container, speed) {
    const track = container.querySelector('.marquee__track');
    if (!track || track.dataset.ready) return;
    const period = track.scrollWidth;
    if (!period) return;
    const originals = Array.from(track.children);
    const copies = Math.max(1, Math.ceil((window.innerWidth * 1.2) / period));
    for (let c = 0; c < copies; c += 1) {
      originals.forEach((node) => {
        const clone = node.cloneNode(true);
        clone.setAttribute('aria-hidden', 'true');
        track.appendChild(clone);
      });
    }
    track.style.setProperty('--marq-shift', `-${period}px`);
    track.style.animationDuration = `${(period / speed).toFixed(1)}s`;
    track.dataset.ready = '1';
  }
  const initMarquees = () => {
    $$('[data-marquee]').forEach((m) => setupMarquee(m, 45));
    $$('.bigmarquee').forEach((m) => setupMarquee(m, 70));
  };
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(initMarquees); else initMarquees();

  /* ---------- Live ticker fallback (TradingView unavailable) ---------- */
  const ticker = $('[data-ticker]');
  if (ticker) {
    setTimeout(() => {
      if (ticker.querySelector('iframe')) return;
      ticker.classList.add('is-fallback');
      const fb = ticker.querySelector('.ticker__fallback');
      if (fb) setupMarquee(fb, 40);
    }, 5000);
  }

  /* ---------- Preview video modal ---------- */
  const videoModal = $('[data-video-modal]');
  const videoFrame = videoModal && $('[data-video-frame]', videoModal);
  const closeVideo = () => { if (!videoModal) return; videoModal.hidden = true; videoFrame.innerHTML = ''; document.body.classList.remove('is-locked'); };
  document.addEventListener('click', (e) => {
    const opener = e.target.closest('[data-video-open]');
    if (opener && videoModal) {
      e.preventDefault();
      let src;
      try { src = new URL(opener.dataset.videoOpen, location.href); } catch { return; }
      if (!/^(www\.)?(youtube(-nocookie)?\.com|player\.vimeo\.com)$/.test(src.hostname)) return;
      src.searchParams.set('autoplay', '1');
      const iframe = document.createElement('iframe');
      iframe.src = src.toString();
      iframe.title = 'Course preview';
      iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      iframe.allowFullscreen = true;
      videoFrame.replaceChildren(iframe);
      videoModal.hidden = false;
      document.body.classList.add('is-locked');
    }
    if (e.target.closest('[data-video-modal] [data-close]')) closeVideo();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && videoModal && !videoModal.hidden) closeVideo(); });

  /* ---------- Policy navigation: highlight current page ---------- */
  $$('.legal__nav a').forEach((a) => { if (a.getAttribute('href') === location.pathname) a.setAttribute('aria-current', 'page'); });

  /* ---------- Contact form → WhatsApp or email ---------- */
  const contactForm = $('[data-contact-form]');
  contactForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const submitter = e.submitter || contactForm.querySelector('[data-send="whatsapp"]');
    const data = new FormData(contactForm);
    const name = String(data.get('name') || '').trim();
    const topic = String(data.get('topic') || '').trim();
    const message = String(data.get('message') || '').trim();
    const error = $('[data-form-error]', contactForm);
    if (name.length < 2 || message.length < 5) {
      error.textContent = 'Please add your name and a short message.';
      error.hidden = false;
      return;
    }
    error.hidden = true;
    const text = `Hi, I'm ${name}.\nTopic: ${topic}\n\n${message}`;
    if (submitter.dataset.send === 'email') {
      location.href = `mailto:${submitter.dataset.email}?subject=${encodeURIComponent(topic)}&body=${encodeURIComponent(text)}`;
    } else {
      window.open(`https://wa.me/${submitter.dataset.wa}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    }
  });
})();

/* PRAWTAP FX · checkout: details form → server order → Razorpay → server verification */
(() => {
  'use strict';

  const modal = document.querySelector('[data-checkout]');
  if (!modal) return;
  const form = modal.querySelector('[data-checkout-form]');
  const demoPane = modal.querySelector('[data-demo-pay]');
  const payBtn = form.querySelector('[data-pay-btn]');
  const payLabel = form.querySelector('[data-pay-label]');
  const payText = payLabel.textContent;
  const formError = form.querySelector('[data-form-error]');
  const mode = document.body.dataset.paymentMode || 'demo';
  modal.querySelector(`[data-mode-note="${mode}"]`)?.removeAttribute('hidden');

  let lastFocus = null;
  let order = null;

  /* ---------- open / close ---------- */
  function open() {
    lastFocus = document.activeElement;
    showForm();
    modal.hidden = false;
    modal.classList.remove('is-closing');
    document.body.classList.add('is-locked');
    setTimeout(() => form.elements.name.focus({ preventScroll: true }), 80);
  }
  function close() {
    if (modal.hidden) return;
    modal.classList.add('is-closing');
    setTimeout(() => {
      modal.hidden = true;
      modal.classList.remove('is-closing');
      document.body.classList.remove('is-locked');
      setLoading(false);
      if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    }, 230);
  }
  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-enroll]');
    if (!trigger) return;
    e.preventDefault();
    open();
  });
  modal.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) close(); });
  document.addEventListener('keydown', (e) => {
    if (modal.hidden) return;
    if (e.key === 'Escape') close();
    if (e.key === 'Tab') {
      const focusable = Array.from(modal.querySelectorAll('a[href], button:not([disabled]), input, select, textarea')).filter((el) => el.offsetParent !== null);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  if (location.hash === '#enroll') open();

  /* ---------- validation (the server validates again) ---------- */
  function validate(d) {
    const errors = {};
    if (d.name.length < 2 || !/^[\p{L}\p{M}' .-]+$/u.test(d.name)) errors.name = 'Please enter your full name (letters only).';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email)) errors.email = 'Please enter a valid email address.';
    const digits = d.phone.replace(/[\s().-]/g, '');
    if (!/^(\+?91|0)?[6-9]\d{9}$/.test(digits) && !/^\+(?!91)\d{8,15}$/.test(digits)) errors.phone = 'Please enter a valid 10-digit mobile number.';
    if (!d.acceptTerms) errors.acceptTerms = 'Please accept the terms to continue.';
    return errors;
  }
  function showErrors(errors = {}) {
    form.querySelectorAll('[data-err]').forEach((el) => {
      const msg = errors[el.dataset.err] || '';
      el.textContent = msg;
      el.closest('.field')?.classList.toggle('is-invalid', Boolean(msg));
    });
    const firstKey = Object.keys(errors)[0];
    if (firstKey && form.elements[firstKey]) form.elements[firstKey].focus();
  }
  form.addEventListener('input', (e) => {
    const field = e.target.closest('.field, .check');
    const key = e.target.name;
    const err = key && form.querySelector(`[data-err="${key}"]`);
    if (err && err.textContent) {
      err.textContent = '';
      field?.classList.remove('is-invalid');
    }
  });

  function showFormError(message) {
    formError.textContent = message || '';
    formError.hidden = !message;
  }
  function setLoading(on, label) {
    payBtn.classList.toggle('is-loading', on);
    payBtn.disabled = on;
    payLabel.textContent = on ? label || 'Please wait…' : payText;
  }
  function showForm() {
    form.hidden = false;
    demoPane.hidden = true;
  }

  async function postJson(url, body) {
    let res;
    try {
      res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    } catch {
      throw new Error('Network error. Please check your internet connection and try again.');
    }
    let data = {};
    try { data = await res.json(); } catch { /* empty body */ }
    if (!res.ok) {
      const err = new Error(data.error || 'Something went wrong. Please try again.');
      err.fields = data.fields;
      throw err;
    }
    return data;
  }

  function loadRazorpay() {
    if (window.Razorpay) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://checkout.razorpay.com/v1/checkout.js';
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('Could not load the secure payment window. Please check your connection or disable ad-blockers and try again.'));
      document.head.appendChild(s);
    });
  }

  /* ---------- submit ---------- */
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    showFormError('');
    const data = {
      name: form.elements.name.value.trim().replace(/\s+/g, ' '),
      email: form.elements.email.value.trim(),
      phone: form.elements.phone.value.trim(),
      acceptTerms: form.elements.acceptTerms.checked,
    };
    const errors = validate(data);
    showErrors(errors);
    if (Object.keys(errors).length) return;

    setLoading(true, 'Creating secure order…');
    try {
      order = await postJson('/api/orders', data);
      if (order.mode === 'demo') {
        setLoading(false);
        form.hidden = true;
        demoPane.hidden = false;
        demoPane.querySelector('[data-demo-success]').focus();
        return;
      }
      setLoading(true, 'Opening secure payment…');
      await loadRazorpay();
      openRazorpay(order);
    } catch (err) {
      setLoading(false);
      if (err.fields) showErrors(err.fields);
      showFormError(err.message);
    }
  });

  function openRazorpay(o) {
    const rzp = new window.Razorpay({
      key: o.keyId,
      order_id: o.orderId,
      amount: o.amount,
      currency: o.currency,
      name: o.name,
      description: o.description,
      image: `${location.origin}/assets/logo/prawtap-mark-512.png`,
      prefill: o.prefill,
      notes: { course: o.description },
      theme: { color: '#D9A13B', backdrop_color: 'rgba(3,4,7,0.85)' },
      retry: { enabled: true, max_count: 3 },
      modal: {
        confirm_close: true,
        ondismiss: () => {
          setLoading(false);
          showFormError('Payment window closed. No money was taken. You can try again any time.');
        },
      },
      handler: (resp) => verify(resp),
    });
    rzp.on('payment.failed', (resp) => {
      showFormError((resp && resp.error && resp.error.description) || 'Payment failed. Please try again or use another payment method.');
    });
    rzp.open();
  }

  async function verify(resp) {
    setLoading(true, 'Confirming payment…');
    try {
      const res = await postJson('/api/payments/verify', resp);
      window.location.assign(res.redirect);
    } catch (err) {
      setLoading(false);
      showFormError(`${err.message} Order ID: ${resp.razorpay_order_id}`);
    }
  }

  /* ---------- demo mode (no Razorpay keys yet) ---------- */
  demoPane.querySelector('[data-demo-success]').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.classList.add('is-loading');
    btn.disabled = true;
    try {
      const res = await postJson('/api/payments/verify', { demo: true, orderId: order && order.orderId });
      window.location.assign(res.redirect);
    } catch (err) {
      btn.classList.remove('is-loading');
      btn.disabled = false;
      showForm();
      showFormError(err.message);
    }
  });
  demoPane.querySelector('[data-demo-cancel]').addEventListener('click', () => {
    showForm();
    showFormError('Demo payment cancelled.');
  });
})();

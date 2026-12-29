# Prawtap FX · Master Forex with Prawtap

Premium course website for **Master Forex with Prawtap**, with Razorpay checkout built in.

- Dark luxury design (gold and emerald) with motion graphics: animated neural-network background, a live-drawing Smart Money Concepts chart, floating glass cards, a 3D network globe, scroll reveals and marquee reviews
- Custom Prawtap FX logo (SVG + PNG) in `public/assets/logo/`
- Complete one-course sales page: curriculum (12 modules, 50 lessons), mentor, live forex session clock, reviews, pricing, FAQ
- Razorpay checkout (UPI, cards, net banking, wallets) with server-side order creation, signature verification, capture and webhooks
- Policy pages that Razorpay checks during activation: Contact, Terms, Privacy, Refunds, Shipping & Delivery, plus a Risk Disclaimer
- Thank-you page that shows the private course link only after a verified payment
- SEO basics (meta tags, social preview image, sitemap, structured data), security headers, rate limiting
- **No dependencies.** Plain Node.js, so there's nothing to `npm install`

## 1. Run it on your computer

1. Install [Node.js](https://nodejs.org) version 20.12 or newer.
2. Open a terminal in this folder and run:

   ```bash
   npm start
   ```

3. Open http://localhost:3000

Without Razorpay keys the site runs in **demo mode**: the checkout simulates a payment so you can see the full flow. No money moves.

## 2. Add your details

Everything you'll want to change is in **`site.config.js`**: price and MRP, contact details and address, WhatsApp number, social links, mentor bio and stats, curriculum, bonuses, reviews and FAQs. Save and refresh. In production, restart the server after editing.

Also:

- **Your photo:** add it as `public/assets/img/mentor.jpg` (portrait, about 900×1100) and set `mentor.photo: '/assets/img/mentor.jpg'`.
- **Preview video (optional):** set `course.previewVideoUrl` to a YouTube embed link, e.g. `https://www.youtube-nocookie.com/embed/VIDEO_ID`.
- **Logo files** for Instagram, YouTube and print: `public/assets/logo/` (`prawtap-logo.png`, `prawtap-logo-stacked.png`, `prawtap-mark-512.png` and the SVG originals).

## 3. Connect Razorpay

1. Sign up at [razorpay.com](https://razorpay.com) and complete KYC. Razorpay reviews your live website; these pages are already included:
   `/contact`, `/#pricing`, `/terms`, `/privacy`, `/refund-policy`, `/shipping-policy`.
2. In the Razorpay Dashboard go to **Account & Settings → API Keys** and generate **Test** keys.
3. Copy `.env.example` to `.env` and fill in:

   ```
   RAZORPAY_KEY_ID=rzp_test_xxxxxxxx
   RAZORPAY_KEY_SECRET=xxxxxxxxxxxxxxxx
   ```

4. Restart (`npm start`). The checkout now opens real Razorpay in **test mode**. Use Razorpay's test cards or test UPI to try it.
5. Add a webhook (**Account & Settings → Webhooks**) so payments are confirmed even if a buyer closes the tab:
   - URL: `https://YOUR-DOMAIN/api/webhooks/razorpay`
   - Events: `payment.authorized`, `payment.captured`, `order.paid`
   - Secret: any long random text. Put the same text in `RAZORPAY_WEBHOOK_SECRET`.
6. Set `COURSE_ACCESS_URL` (your private course link) and optionally `COMMUNITY_URL` (Telegram/WhatsApp group). Buyers see these on the thank-you page after a verified payment.
7. After Razorpay activates your account, swap in your **live** keys (`rzp_live_...`).

How payments stay secure:

- The price comes from `site.config.js` on the server. A buyer can't change it from the browser.
- Each payment is checked with Razorpay's HMAC signature using your secret key, then the amount is confirmed with Razorpay and the payment is captured.
- The webhook, protected by its own signature, is a backup confirmation.
- Orders are saved in `data/orders.json`. Your Razorpay Dashboard remains the official record of every payment.

## 4. Put it online

The site needs a host that runs Node.js, served over **HTTPS** (Razorpay requires it).

**Render.com (simplest):** push this folder to a GitHub repository, then create a new **Web Service** in Render → connect the repo → Start command `npm start` → add the variables from `.env` under **Environment** → add your domain. Set `NODE_ENV=production` and `SITE_URL=https://your-domain`. If you want `data/orders.json` to survive redeploys, attach a persistent disk and point `DATA_DIR` at it.

**Railway, a VPS or Hostinger Node hosting** also work: run `npm start` (for example with `pm2`) behind Nginx with an HTTPS certificate, and keep `TRUST_PROXY=1`.

## 5. Before you go live

- [ ] Replace the **sample reviews** and the **student/rating numbers** (`socialProof`, `mentor.stats`, `testimonials`) with real ones. Fake reviews and made-up claims count as misleading advertising under India's Consumer Protection Act.
- [ ] Add your real photo, bio, contact details, registered address, legal name and city.
- [ ] Set your real price, MRP and refund window, and make sure the policy pages match how you actually work.
- [ ] Have a professional review the policy pages for your business.
- [ ] Keep course content education-only. Don't promote unauthorised forex platforms: the RBI's Alert List names training providers that do, and Indian residents may trade forex only through RBI-authorised platforms or recognised exchanges.
- [ ] Set `SITE_URL`, `NODE_ENV=production`, and live Razorpay keys.

## Tests

```bash
npm test
```

The tests cover signature checks, price tampering, forged and underpaid payments, payment capture, webhooks, demo mode, input validation, path traversal and page rendering.

## Project structure

```
site.config.js        ← your content and prices
.env.example          ← copy to .env for Razorpay keys and secrets
server/
  index.js            ← starts the server
  app.js              ← routes, payment API, static files
  payments.js         ← Razorpay API + signature checks
  render.js, art.js   ← page templates, curriculum/reviews/FAQ builders, chart graphics
  config.js, store.js, security.js, icons.js
views/                ← HTML pages and shared partials (header, footer, checkout)
public/
  css/style.css       ← all styling and animations
  js/                 ← hero animations, sessions globe, checkout, thank-you page
  assets/             ← logo files, social image, mentor placeholder
tests/                ← automated tests (node --test)
```

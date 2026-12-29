/**
 * PRAWTAP FX — website settings and course content.
 *
 * Edit this file to change prices, contact details, mentor info, curriculum,
 * reviews and FAQs. Restart the server after saving.
 *
 * Secrets (Razorpay keys, your private course link) go in the .env file, never here.
 */
module.exports = {
  brand: {
    name: 'Prawtap FX',
    // Registered business / proprietor name exactly as on your Razorpay KYC.
    legalName: 'Prawtap FX',
    tagline: 'Master the Markets',
    // Fallback only. Set SITE_URL in .env to your real domain.
    siteUrl: 'https://www.prawtapfx.com',
  },

  contact: {
    email: 'support@prawtapfx.com',
    phone: '+91 90000 00000',
    // Country code + number, digits only. Used for the WhatsApp button.
    whatsapp: '919000000000',
    address: 'Your registered business address, City, State – PIN, India',
    // City whose courts handle disputes (used in Terms & Conditions).
    city: 'Your City',
    hours: 'Mon–Sat, 10:00 AM – 7:00 PM IST',
    // Named contact for privacy/grievance requests (required for Indian websites).
    grievanceOfficer: 'Prawtap',
  },

  legal: {
    lastUpdated: '29 December 2026',
  },

  // Leave a link empty ('') to hide that icon.
  social: {
    instagram: 'https://instagram.com/',
    youtube: 'https://youtube.com/',
    telegram: 'https://t.me/',
    x: '',
  },

  course: {
    name: 'Master Forex with Prawtap',
    // Price charged at checkout, in rupees. The server always uses this value,
    // so buyers cannot change it from the browser.
    price: 4999,
    // Shown struck-through next to the price. Set equal to price to hide it.
    mrp: 9999,
    currency: 'INR',
    language: 'Hindi & English',
    level: 'Beginner to Advanced',
    refundDays: 7,
    // How buyers receive the course (shown on the Shipping & Delivery page).
    deliveryNote: 'Access details are shown on screen right after payment and shared on your email/WhatsApp within 24 hours.',
    // Optional YouTube trailer, e.g. 'https://www.youtube-nocookie.com/embed/VIDEO_ID'
    previewVideoUrl: '',
  },

  // Social proof shown in the hero. Use only real numbers. Set to '' to hide.
  socialProof: {
    rating: '4.9',
    students: '2,000+',
  },

  mentor: {
    name: 'Prawtap',
    title: 'Founder, Prawtap FX · Full-time Forex Trader',
    // Replace with your real photo, e.g. '/assets/img/mentor.jpg' (portrait, ~900×1100).
    photo: '/assets/img/mentor.svg',
    bio: [
      'Prawtap is a full-time forex trader and the founder of Prawtap FX, specialising in price action and Smart Money Concepts on major currency pairs and gold.',
      'After years of trial, error and expensive lessons in the markets, Prawtap turned everything that works into one structured, rules-based process, and built Master Forex with Prawtap to teach it step by step.',
      'The philosophy is simple: understand why price moves, protect your capital first, and only trade when your plan says so.',
    ],
    // Use only real, verifiable numbers.
    stats: [
      { value: '7+', label: 'Years in the markets' },
      { value: '2,000+', label: 'Students mentored' },
      { value: 'FX · Gold', label: 'Core markets' },
    ],
  },

  // Each lesson: [title, minutes]. Totals on the page are calculated automatically.
  curriculum: [
    {
      title: 'Forex Foundations',
      summary: 'How the world’s largest market works, and how to take part legally and safely.',
      lessons: [
        ['What forex is and who really moves the market', 18],
        ['Currency pairs, pips, lots and leverage', 26],
        ['Market sessions and the best times to trade', 17],
        ['Brokers, regulation and trading legally in India', 22],
        ['Setting up TradingView and a practice (demo) account', 24],
      ],
    },
    {
      title: 'Candlesticks & Chart Reading',
      summary: 'Read every candle and every timeframe with confidence.',
      lessons: [
        ['Anatomy of a candlestick', 15],
        ['High-probability candlestick patterns', 28],
        ['Choosing timeframes and what each one tells you', 19],
        ['Building a clean, professional chart layout', 16],
      ],
    },
    {
      title: 'Market Structure',
      summary: 'The backbone of every trade: trends, swings and structure shifts.',
      lessons: [
        ['Trends, ranges and swing points', 22],
        ['Break of Structure (BOS) and Change of Character (CHoCH)', 31],
        ['Internal vs. external structure', 24],
        ['Mapping structure on any pair, step by step', 27],
      ],
    },
    {
      title: 'Support, Resistance & Supply/Demand',
      summary: 'Draw only the levels that matter, and skip the noise.',
      lessons: [
        ['Drawing key levels that actually hold', 21],
        ['Supply and demand zones', 26],
        ['Flip zones and retests', 18],
        ['The most common level-drawing mistakes', 14],
      ],
    },
    {
      title: 'Smart Money Concepts',
      summary: 'Understand how institutions engineer liquidity and move price.',
      lessons: [
        ['How institutions build their positions', 23],
        ['Liquidity: equal highs/lows and stop hunts', 29],
        ['Order blocks and breaker blocks', 34],
        ['Fair value gaps (imbalances)', 27],
        ['Premium vs. discount pricing', 19],
      ],
    },
    {
      title: 'Multi-Timeframe Analysis',
      summary: 'From higher-timeframe bias to precise lower-timeframe entries.',
      lessons: [
        ['Top-down analysis: monthly to 5-minute', 28],
        ['Aligning timeframes for confluence', 22],
        ['Your daily and weekly bias routine', 18],
      ],
    },
    {
      title: 'Entry Models & Execution',
      summary: 'Three repeatable setups with clear rules for entry, stop and target.',
      lessons: [
        ['Setup 1: Liquidity sweep + structure shift', 36],
        ['Setup 2: Order block retest', 32],
        ['Setup 3: Trend-continuation pullback', 29],
        ['Placing stop-loss and take-profit', 21],
        ['Managing a live trade: partials and break-even', 24],
      ],
    },
    {
      title: 'Risk & Money Management',
      summary: 'Protect your capital first. Profits come second.',
      lessons: [
        ['The 1% rule and why it saves accounts', 17],
        ['Position sizing and lot calculation', 26],
        ['Risk-to-reward, win rate and expectancy', 23],
        ['Surviving drawdowns', 19],
      ],
    },
    {
      title: 'Trading Psychology',
      summary: 'Build the mindset and routines of a disciplined trader.',
      lessons: [
        ['Fear, greed and revenge trading', 21],
        ['Building a pre-trade routine', 16],
        ['Discipline systems that actually work', 19],
        ['Handling losing streaks', 17],
      ],
    },
    {
      title: 'Fundamentals & News',
      summary: 'Know what moves currencies, and when to stay out.',
      lessons: [
        ['The economic calendar, decoded', 18],
        ['Interest rates, inflation (CPI) and jobs data (NFP)', 27],
        ['Trading around high-impact news', 22],
        ['Gold (XAU/USD) and the US dollar', 24],
      ],
    },
    {
      title: 'Trading Plan, Backtesting & Journaling',
      summary: 'Turn knowledge into a tested, written process.',
      lessons: [
        ['Writing your personal trading plan', 24],
        ['Backtesting a strategy the right way', 33],
        ['Journaling and weekly performance reviews', 21],
        ['Metrics that matter: R-multiple, win rate, drawdown', 18],
      ],
    },
    {
      title: 'Live Sessions & Case Studies',
      summary: 'Watch the complete process applied to real charts.',
      lessons: [
        ['Live market analysis walkthroughs', 45],
        ['Real trade breakdowns: wins and losses', 40],
        ['Q&A: the most common student mistakes', 30],
        ['Your roadmap after the course', 15],
      ],
    },
  ],

  bonuses: [
    'Trading plan & pre-trade checklist templates',
    'Position-size & risk calculator (spreadsheet)',
    'Trade journal template with weekly review sheet',
    'Private student community',
    'Certificate of completion',
  ],

  // Checklist on the pricing card.
  inclusions: [
    '{modules} in-depth modules · {lessons} HD video lessons',
    '3 rule-based entry models with chart examples',
    'Risk calculator, trading plan & journal templates',
    'Live market breakdowns & case studies',
    'Private student community access',
    'Lifetime access + all future updates',
    'Certificate of completion',
    'Email & WhatsApp support',
  ],

  // SAMPLE REVIEWS: replace with real student reviews before going live.
  testimonials: [
    { name: 'Rohit K.', city: 'Pune', text: 'I had watched hundreds of YouTube videos and was still confused. The market structure module finally made everything click.' },
    { name: 'Sneha P.', city: 'Ahmedabad', text: 'The risk management lessons changed how I trade. I now follow a written plan instead of guessing.' },
    { name: 'Aman J.', city: 'Delhi', text: 'Clear explanations in simple Hindi, zero fluff. The live chart breakdowns are my favourite part of the course.' },
    { name: 'Karthik R.', city: 'Bengaluru', text: 'As a working professional, lifetime access mattered a lot. I study at night at my own pace.' },
    { name: 'Priya S.', city: 'Jaipur', text: 'Order blocks and liquidity sounded like jargon to me. Prawtap explains them on real charts, step by step.' },
    { name: 'Vikram T.', city: 'Lucknow', text: 'The journal template alone fixed my overtrading. A very structured course.' },
    { name: 'Neha G.', city: 'Mumbai', text: 'Finally a course that talks honestly about risk instead of promising overnight riches.' },
    { name: 'Arjun M.', city: 'Hyderabad', text: 'The backtesting module was eye-opening. Now I know my numbers before I risk a single rupee.' },
  ],

  faqs: [
    {
      q: 'Is this course suitable for complete beginners?',
      a: 'Yes. Module 1 starts from zero: what forex is, how pairs and pips work and how to set up your charts. Each module builds on the previous one, all the way to advanced Smart Money Concepts and live case studies.',
    },
    {
      q: 'How long will I have access?',
      a: 'Lifetime. Learn at your own pace on mobile, tablet or laptop, rewatch any lesson whenever you want, and get every future update at no extra cost.',
    },
    {
      q: 'Which language is the course taught in?',
      a: 'The course is taught in {language}, with trading terms explained in plain words so you never feel lost.',
    },
    {
      q: 'How much money do I need to start?',
      a: 'You can learn and practise on a free demo account with zero capital. Trade real money only after you have a tested plan, and only with money you can afford to lose.',
    },
    {
      q: 'Is forex trading legal in India?',
      a: 'Indian residents may trade forex only in permitted currency pairs on recognised Indian exchanges (NSE, BSE, MSE) through SEBI-registered brokers, or on platforms authorised by the RBI. Trading on unauthorised platforms is not permitted under FEMA. Module 1 covers these rules in detail.',
    },
    {
      q: 'Will I get buy/sell signals or guaranteed profits?',
      a: 'No. This is an education program. We do not provide tips, signals or investment advice, and nobody can honestly guarantee profits in trading. You will learn a complete process to make your own decisions.',
    },
    {
      q: 'How do I get access after payment?',
      a: 'Right after a successful payment you will see your access details on the confirmation page. We also share them on your email/WhatsApp within 24 hours.',
    },
    {
      q: 'Which payment methods do you accept?',
      a: 'UPI, debit and credit cards, net banking and popular wallets, all processed securely by Razorpay. We never see or store your card details.',
    },
    {
      q: 'Do you offer refunds?',
      a: 'Yes. You can request a refund within {refundDays} days of purchase as per our Refund Policy. See the Cancellation & Refund Policy page for the full conditions.',
    },
    {
      q: 'What if I get stuck or have questions?',
      a: 'Ask in the private student community or reach our support team on email or WhatsApp. We are here to help you through every module.',
    },
  ],

  features: {
    // Live market ticker strip (TradingView widget). Set false to hide.
    marketTicker: true,
  },
};

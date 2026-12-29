'use strict';

// Line icons (24×24, currentColor). Used in templates as {{{icon.name}}}.
const paths = {
  check: '<path d="M5 12.5l4.2 4.2L19 7"/>',
  x: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  play: '<path d="M8.5 5.8v12.4L19 12z" fill="currentColor" stroke="none"/>',
  playCircle: '<circle cx="12" cy="12" r="9"/><path d="M10 8.6v6.8l5.4-3.4z" fill="currentColor" stroke="none"/>',
  star: '<path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z" fill="currentColor" stroke="none"/>',
  shield: '<path d="M12 3l7.5 3v5.6c0 4.6-3.2 8.3-7.5 9.4-4.3-1.1-7.5-4.8-7.5-9.4V6z"/><path d="M8.8 12.2l2.2 2.2 4.4-4.6"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V7.8a3.5 3.5 0 017 0v2.7"/>',
  candles: '<path d="M6 3.5v17M12 6v12M18 3v14"/><rect x="4" y="7" width="4" height="8" rx="1" fill="currentColor" fill-opacity=".18"/><rect x="10" y="9" width="4" height="5" rx="1"/><rect x="16" y="5" width="4" height="9" rx="1" fill="currentColor" fill-opacity=".18"/>',
  bank: '<path d="M3 9.5L12 4l9 5.5"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8"/><path d="M3 20.5h18"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".8" fill="currentColor"/><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3"/>',
  video: '<rect x="2.5" y="6" width="13.5" height="12" rx="2.5"/><path d="M16 10.4l5.5-3.2v9.6L16 13.6z"/>',
  infinity: '<path d="M7.2 8.5C4.4 8.5 3 10.3 3 12s1.4 3.5 4.2 3.5c3.9 0 5.7-7 9.6-7 2.8 0 4.2 1.8 4.2 3.5s-1.4 3.5-4.2 3.5c-3.9 0-5.7-7-9.6-7z"/>',
  users: '<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 5.2a3.3 3.3 0 010 6.6M18.2 14.8c1.9.7 3 2.4 3.3 5.2"/>',
  award: '<circle cx="12" cy="9" r="5.5"/><path d="M8.6 13.4L7 21l5-2.6 5 2.6-1.6-7.6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z"/>',
  gift: '<rect x="3.5" y="8" width="17" height="4.5" rx="1"/><path d="M5 12.5V20h14v-7.5M12 8v12"/><path d="M12 8c-1.5-3.5-5.5-3.8-5.5-1.5S9.5 8 12 8zm0 0c1.5-3.5 5.5-3.8 5.5-1.5S14.5 8 12 8z"/>',
  arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  arrowUpRight: '<path d="M7 17L17 7M8 7h9v9"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M4 7l8 6 8-6"/>',
  phone: '<path d="M5 4h3.5l1.8 4.5-2.2 1.4a11 11 0 005.9 5.9l1.4-2.2L20 15.5V19a1.5 1.5 0 01-1.6 1.5C10.6 20 4 13.4 3.5 5.6A1.5 1.5 0 015 4z"/>',
  pin: '<path d="M12 21s7-6.2 7-11.5A7 7 0 005 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  whatsapp: '<path d="M12 3.2a8.8 8.8 0 00-7.6 13.2L3.2 20.8l4.5-1.2A8.8 8.8 0 1012 3.2z"/><path d="M8.7 8c.2-.5.5-.5.8-.5h.6c.2 0 .4.1.5.4l.8 1.9c.1.3 0 .5-.1.7l-.5.6c-.1.2-.2.4 0 .6.6 1 1.6 2 2.7 2.6.2.1.4.1.6-.1l.6-.7c.2-.2.4-.3.7-.2l1.9.9c.3.1.4.3.4.5 0 .5-.2 1.4-1 1.9-.7.5-1.8.6-3.5-.1-2.1-.9-3.9-2.9-4.6-4.4-.6-1.3-.5-2.5.1-3.1z" fill="currentColor" stroke="none"/>',
  instagram: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none"/>',
  youtube: '<rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="M10 9.2v5.6l4.8-2.8z" fill="currentColor" stroke="none"/>',
  telegram: '<path d="M21 4.2L3 11.3l5.8 2.1L18 7.6l-7.2 7.2.1 5.1 3-3.5 4.4 3.2z"/>',
  xSocial: '<path d="M4 4h4.6L20 20h-4.6z"/><path d="M19.6 4l-6.5 7.2M10.9 12.8L4.4 20"/>',
  quote: '<path d="M9.5 6.5C6.4 7.4 4.8 9.7 4.8 12.9v4.6h5.4V12H7.6c.1-1.9 1-3.1 2.6-3.7zM18.7 6.5c-3.1.9-4.7 3.2-4.7 6.4v4.6h5.4V12h-2.6c.1-1.9 1-3.1 2.6-3.7z" fill="currentColor" stroke="none"/>',
  sparkle: '<path d="M12 3l1.9 5.6L19.5 10.5l-5.6 1.9L12 18l-1.9-5.6-5.6-1.9 5.6-1.9z"/>',
  devices: '<rect x="2.5" y="4.5" width="14" height="10" rx="1.5"/><path d="M6 18.5h7M9.5 14.5v4"/><rect x="17.5" y="8" width="4" height="10.5" rx="1"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 016.5 3H20v15H6.5A2.5 2.5 0 004 20.5z"/><path d="M4 20.5A2.5 2.5 0 016.5 18H20v3H6.5"/>',
  trendUp: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  refund: '<path d="M4 12a8 8 0 1 0 2.5-5.8"/><path d="M4 4v4.5h4.5"/><path d="M12 8v8M14.5 9.8c-.5-.8-1.4-1.2-2.5-1.2-1.4 0-2.4.7-2.4 1.7 0 2.3 5 1.2 5 3.6 0 1-1 1.7-2.6 1.7-1.2 0-2.1-.5-2.6-1.3"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h10"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  upi: '<path d="M7 4l-3 16M13 4l-3 16"/><path d="M15.5 6.5L20 12l-4.5 5.5"/>',
  card: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 9.5h19M6 15h4"/>',
  netbank: '<path d="M3 9.5L12 4l9 5.5"/><path d="M5 10v7M9.5 10v7M14.5 10v7M19 10v7"/><path d="M3 20h18"/>',
  wallet: '<path d="M4 7.5h14.5A2.5 2.5 0 0121 10v7.5a2.5 2.5 0 01-2.5 2.5h-13A2.5 2.5 0 013 17.5V6.5A2.5 2.5 0 015.5 4H17"/><circle cx="16.5" cy="13.8" r="1.2" fill="currentColor" stroke="none"/>',
};

const icon = {};
for (const [name, body] of Object.entries(paths)) {
  icon[name] =
    `<svg class="i i-${name}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" ` +
    `stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
}

module.exports = { icon };

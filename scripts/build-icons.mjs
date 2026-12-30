#!/usr/bin/env node
/**
 * Writes src/components/ui/icons.generated.ts: the app's icons, drawn from Solar Linear (480 Design, CC BY 4.0,
 * `@iconify-json/solar`), plus our own dog and cat in the same line (1.5 pt, round ends, closed outlines) and the
 * brand marks of Google, Apple and Outlook (Material Design Icons, Apache 2.0, `@iconify-json/mdi`).
 * Founder's choice of 30/12/2026. Run `node scripts/build-icons.mjs` after changing the table below.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const solar = JSON.parse(readFileSync(require.resolve('@iconify-json/solar/icons.json'), 'utf8'));
const mdi = JSON.parse(readFileSync(require.resolve('@iconify-json/mdi/icons.json'), 'utf8'));

const S = 'fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"';
const dot = (x, y, r = 1.1) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor"/>`;
/** Our own drawings: Solar's dog and cat were too small and busy at 20 pt (founder, 30/12/2026). */
const OWN = {
  dog: `<path ${S} d="M7.4 5.9 C7.9 5.3 8.5 4.9 9.2 4.6 C10.1 4.3 11 4.2 12 4.2 C15 4.2 17.4 6 17.4 8.8 V14 C17.4 17.6 15 20 12 20 C9 20 6.6 17.6 6.6 14 V8.8 C6.6 7.4 7.2 6.2 7.4 5.9"/><path ${S} d="M7.4 5.9 C5.4 4.7 2.9 5.4 2.5 8.2 C2.1 10.9 3.3 13.6 5.1 13.7 C6 13.8 6.6 13 6.6 12"/><path ${S} d="M16.6 5.9 C18.6 4.7 21.1 5.4 21.5 8.2 C21.9 10.9 20.7 13.6 18.9 13.7 C18 13.8 17.4 13 17.4 12"/>${dot(9.7, 10.8)}${dot(14.3, 10.8)}<ellipse cx="12" cy="14.3" rx="1.7" ry="1.2" fill="currentColor"/><path ${S} d="M12 15.4 V16.6 M10.3 17 Q12 18.4 13.7 17"/>`,
  cat: `<path ${S} d="M4.3 16 C3.9 15.3 3.7 14.5 3.7 13.6 C3.7 12 4.2 10.6 5 9.5 L5 4.4 Q5.1 3.5 5.9 4 L9.3 6.4 Q12 5.6 14.7 6.4 L18.1 4 Q18.9 3.5 19 4.4 L19 9.5 C19.8 10.6 20.3 12 20.3 13.6 C20.3 17.4 16.6 20 12 20 C9.6 20 7.5 19.3 6.1 18.1 C5.4 17.5 4.8 16.8 4.3 16"/><ellipse cx="9" cy="12.4" rx="1.05" ry="1.45" fill="currentColor"/><ellipse cx="15" cy="12.4" rx="1.05" ry="1.45" fill="currentColor"/><path fill="currentColor" d="M10.9 14.7 H13.1 L12 15.9 Z"/><path ${S} d="M12 15.9 Q11.2 17 10.2 16.6 M12 15.9 Q12.8 17 13.8 16.6 M1.6 13.4 L4.6 14.2 M2 16.6 L4.9 15.6 M22.4 13.4 L19.4 14.2 M22 16.6 L19.1 15.6"/>`,
  // The waving hand of the greeting (founder: « la main qui dit au revoir »; Solar has none), filled like Solar Bold.
  'hand-wave': `<g transform="rotate(-16 12 13)"><path d="M9.2 11L8.6 4.6" stroke="currentColor" stroke-width="2.9" stroke-linecap="round"/><path d="M12 10.5L12 3.4" stroke="currentColor" stroke-width="2.9" stroke-linecap="round"/><path d="M14.8 11L15.3 4.4" stroke="currentColor" stroke-width="2.9" stroke-linecap="round"/><path d="M17.3 12.2L18.2 7" stroke="currentColor" stroke-width="2.9" stroke-linecap="round"/><path d="M8.4 15.4L5.2 11.6" stroke="currentColor" stroke-width="2.9" stroke-linecap="round"/><path d="M7.6 11.2 H18.6 V15.4 C18.6 19 16 21.2 13 21.2 C10 21.2 7.6 19 7.6 15.6 Z" fill="currentColor"/></g><path d="M19.6 2.6 C21 3.4 21.9 4.6 22.2 6.1 M18.4 5 C19.2 5.4 19.7 6.1 19.9 6.9 M4.1 18.6 C3.2 18 2.6 17.1 2.3 16" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" fill="none"/>`,
};

/** App name → source. Plain name: Solar Linear; `bold:`: Solar Bold (filled states); `duo:`: Solar Bold Duotone; `mdi:`: brand mark; `own:`: our drawing. */
const ICONS = {
  // Navigation and actions
  'arrow-right': 'arrow-right', 'chevron-down': 'alt-arrow-down', 'chevron-left': 'alt-arrow-left', 'chevron-right': 'alt-arrow-right', 'chevron-up': 'alt-arrow-up',
  'chevrons-down': 'double-alt-arrow-down', 'corner-up-left': 'undo-left', 'external-link': 'square-arrow-right-up', 'maximize-2': 'maximize-square-minimalistic',
  'more-horizontal': 'menu-dots', circle: 'record', repeat: 'repeat', smartphone: 'smartphone', car: 'car', 'refresh-cw': 'refresh', 'rotate-ccw': 'restart', loader: 'refresh-circle', search: 'magnifer', 'text-search': 'magnifer-zoom-in',
  plus: 'add', 'plus-circle': 'add-circle', minus: 'minus', check: 'check', 'check-circle': 'check-circle', 'check-all': 'check-read', x: 'close', 'x-circle': 'close-circle',
  send: 'plain', share: 'share', download: 'download-minimalistic', copy: 'copy', paperclip: 'paperclip', printer: 'printer', 'edit-2': 'pen', 'edit-3': 'pen-new-square', 'trash-2': 'trash-bin-trash',
  sliders: 'tuning-2', settings: 'settings', list: 'list', 'log-in': 'login-2', 'log-out': 'logout-2', key: 'key', lock: 'lock-keyhole', eye: 'eye', 'eye-off': 'eye-closed', 'play': 'play', 'play-circle': 'play-circle',
  // Tabs and places (the active tab is filled: Solar Bold)
  'home-fill': 'bold:home', 'search-fill': 'duo:magnifer', 'calendar-fill': 'bold:calendar', 'inbox-arrow-down-fill': 'bold:inbox-in', 'calendar-month-fill': 'bold:calendar-date', 'chart-box-fill': 'bold:chart-square',
  home: 'home', 'home-variant-outline': 'home-2', 'home-heart': 'home-smile', calendar: 'calendar', 'calendar-month': 'calendar-date', 'calendar-heart': 'calendar-mark',
  inbox: 'inbox', 'inbox-arrow-down': 'inbox-in', 'bar-chart-2': 'chart-2', 'chart-box': 'chart-square', finance: 'graph-up', 'trending-up': 'graph-up', 'trending-down': 'graph-down', activity: 'pulse',
  user: 'user', account: 'user-rounded', 'user-check': 'user-check', 'user-x': 'user-cross', users: 'users-group-rounded', 'account-group-outline': 'users-group-two-rounded', 'human-male-girl': 'users-group-two-rounded',
  map: 'map', 'map-pin': 'map-point', 'map-marker-radius': 'map-point-wave', 'map-marker-star-outline': 'map-point-favourite', navigation: 'gps', globe: 'globe', 'office-building-outline': 'buildings-2', balcony: 'window-frame',
  // Messages and alerts
  bell: 'bell', 'message-circle': 'chat-round-dots', 'message-square': 'chat-square', mail: 'letter', phone: 'phone', 'at-sign': 'mention-circle', 'alert-circle': 'danger-circle', 'alert-triangle': 'danger-triangle', info: 'info-circle',
  // Money and trust
  'credit-card': 'card', 'dollar-sign': 'dollar', 'piggy-bank-outline': 'piggy-bank', percent: 'sale', tag: 'tag', gift: 'gift', award: 'medal-ribbon', shield: 'shield-check', 'check-decagram': 'bold:verified-check', crown: 'bold:crown',
  'scale-balance': 'scale', 'file-text': 'document-text', 'file-pdf-box': 'document', clipboard: 'clipboard', briefcase: 'case', package: 'box', flag: 'flag',
  // Favourites, ratings, moments
  heart: 'heart', 'heart-fill': 'bold:heart', star: 'star', 'star-fill': 'bold:star', smile: 'smile-circle', 'hand-heart': 'duo:hand-heart', 'hand-wave': 'own:hand-wave', zap: 'bolt', clock: 'clock-circle', sun: 'sun', moon: 'moon', 'weather-night': 'moon-stars', sleep: 'sleeping',
  island: 'umbrella', coffee: 'cup-hot', image: 'gallery', camera: 'camera', 'qrcode-scan': 'qr-code', 'volume-2': 'volume-loud', 'wifi-off': 'wi-fi-off', cpu: 'cpu', tool: 'settings-minimalistic', droplet: 'waterdrop',
  // Animals and care
  paw: 'paw', 'paw-off': 'paw', dog: 'own:dog', cat: 'own:cat', rabbit: 'rabbit', turtle: 'turtle', bird: 'bird', fish: 'fish', walk: 'walking', 'food-drumstick': 'chef-hat', 'cookie-outline': 'cookie',
  'toy-brick-outline': 'gamepad-minimalistic', 'bag-personal-outline': 'backpack', 'medical-bag': 'medical-kit', pill: 'pill', needle: 'syringe', 'shower-head': 'bath', tree: 'tree', 'pine-tree': 'tree',
  // Brand marks
  google: 'mdi:google', apple: 'mdi:apple', 'microsoft-outlook': 'mdi:microsoft-outlook',
};

function solarBody(name) {
  let n = name;
  while (solar.aliases?.[n]) n = solar.aliases[n].parent;
  const icon = solar.icons[n];
  if (!icon) throw new Error(`Solar has no ${name}`);
  return { body: icon.body, size: icon.width ?? solar.width ?? 24 };
}

const out = {};
for (const [key, spec] of Object.entries(ICONS)) {
  let icon;
  if (spec.startsWith('own:')) icon = { body: OWN[spec.slice(4)], size: 24 };
  else if (spec.startsWith('mdi:')) {
    const m = mdi.icons[spec.slice(4)];
    if (!m) throw new Error(`mdi has no ${spec}`);
    icon = { body: m.body, size: m.width ?? mdi.width ?? 24 };
  } else if (spec.startsWith('bold:')) icon = solarBody(`${spec.slice(5)}-bold`);
  else if (spec.startsWith('duo:')) icon = solarBody(`${spec.slice(4)}-bold-duotone`);
  else icon = solarBody(`${spec}-linear`);
  out[key] = `<svg viewBox="0 0 ${icon.size} ${icon.size}" xmlns="http://www.w3.org/2000/svg">${icon.body}</svg>`;
}

const lines = Object.entries(out).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`);
writeFileSync(
  new URL('../src/components/ui/icons.generated.ts', import.meta.url),
  `// Generated by scripts/build-icons.mjs: do not edit. Solar icons © 480 Design (CC BY 4.0); brand marks: Material Design Icons (Apache 2.0).\n` +
    `export const ICON_SVGS = {\n${lines.join('\n')}\n} as const;\n`,
);
console.log(`${lines.length} icons written`);

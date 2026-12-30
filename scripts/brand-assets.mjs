/**
 * Every logo image of the app, the site and the e-mails, drawn from one master (logo T3, founder's choice of
 * 30/12/2026): the brown paw with three terracotta motion strokes in a warm cream square, « 4Pets » in deep brown and
 * « Go » in terracotta. Nothing is retouched by hand: change the master here and run
 *   node scripts/brand-assets.mjs
 * (Playwright's Chromium draws the SVG; the wordmark uses Inter Black, installed with the system fonts.)
 */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

export const BRAND = {
  tile: '#F8EEDD', // warm cream square
  paw: '#3E2418', // deep brown
  strokes: '#B94C2E', // terracotta motion strokes
  name: '#2E1A10', // « 4Pets » by day
  go: '#B94C2E', // « Go » by day
  nameNight: '#FEF7EA', // « 4Pets » at night
  goNight: '#E8896A', // « Go » at night (lighter terracotta, readable on the dark ground)
  ivory: '#F7F4ED', // app ground by day (splash)
};

/** The paw and its strokes, in a 46 × 32 box (viewBox 0 6 46 32). The middle stroke starts at x = 1 and its round cap
 * reaches x = −0.75: the drawing is moved 2 to the right inside the box, so no edge cuts it (drawing spans 1.25 → 44.31). */
const PAW = (paw, strokes) =>
  `<path d="M18.55 32.75C18.55 24.65 23.95 21.95 28 21.95C32.05 21.95 37.45 24.65 37.45 32.75C37.45 38.15 32.05 38.15 28 36.8C23.95 38.15 18.55 38.15 18.55 32.75Z" fill="${paw}"/>` +
  `<ellipse cx="16.93" cy="19.25" rx="3.24" ry="3.8232" fill="${paw}"/><ellipse cx="23.68" cy="12.5" rx="3.51" ry="4.1418" fill="${paw}"/>` +
  `<ellipse cx="32.32" cy="12.5" rx="3.51" ry="4.1418" fill="${paw}"/><ellipse cx="39.07" cy="19.25" rx="3.24" ry="3.8232" fill="${paw}"/>` +
  `<path d="M3 20H10M1 27H9M3 34H10" stroke="${strokes}" stroke-width="3.5" stroke-linecap="round" fill="none"/>`;

/** The mark alone (paw and strokes), `w` wide, centred in a `size` square. */
const pawSvg = (size, w, paw = BRAND.paw, strokes = BRAND.strokes) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">` +
  `<g transform="translate(${(size - w) / 2} ${(size - (w * 32) / 46) / 2}) scale(${w / 46}) translate(2 -6)">${PAW(paw, strokes)}</g></svg>`;

/** The cream square with the paw: corners 28 % of the side, paw 74 % of the side; `ring`: a fine edge and a soft lift. */
const tileHtml = (size, { shadow = false, square = false, paw = 0.74, ring = false } = {}) =>
  `<div style="flex:none;width:${size}px;height:${size}px;display:grid;place-items:center;background:${BRAND.tile};border-radius:${square ? 0 : size * 0.28}px;${shadow ? `box-shadow:0 ${size * 0.08}px ${size * 0.22}px rgba(62,36,24,.24);` : ''}${ring ? `box-shadow:inset 0 0 0 ${size / 28}px rgba(62,36,24,.10),0 ${size / 56}px ${size * 0.04}px rgba(62,36,24,.14);` : ''}">${pawSvg(size * paw, size * paw)}</div>`;

const wordmark = (px, night, { weight = 950, tracking = -0.05 } = {}) =>
  `<span style="font:${weight} ${px}px Inter,system-ui,sans-serif;letter-spacing:${tracking}em;color:${night ? BRAND.nameNight : BRAND.name};white-space:nowrap">4Pets<span style="color:${night ? BRAND.goNight : BRAND.go}">Go</span></span>`;

/** Each image: path, size, transparent or not, and the HTML of its content. */
const IMAGES = [];
const add = (file, w, h, html, { opaque = false } = {}) => IMAGES.push({ file, w, h, html, opaque });

// App icon (iOS masks the corners itself): full-bleed cream, paw at 62 % of the side.
add('assets/images/icon.png', 1024, 1024, tileHtml(1024, { square: true, paw: 0.62 }), { opaque: true });
// Android adaptive icon: paw in the 66 % safe zone on a transparent foreground, cream background, white silhouette.
add('assets/images/android-icon-foreground.png', 1024, 1024, `<div style="width:1024px;height:1024px;display:grid;place-items:center">${pawSvg(1024, 560)}</div>`);
add('assets/images/android-icon-background.png', 1024, 1024, `<div style="width:1024px;height:1024px;background:${BRAND.tile}"></div>`, { opaque: true });
add('assets/images/android-icon-monochrome.png', 432, 432, `<div style="width:432px;height:432px;display:grid;place-items:center">${pawSvg(432, 236, '#FFFFFF', '#FFFFFF')}</div>`);
// Splash (ivory ground set in app.json): the square with its soft shadow.
add('assets/images/splash-icon.png', 512, 512, `<div style="width:512px;height:512px;display:grid;place-items:center">${tileHtml(360, { shadow: true })}</div>`);
// Favicons: the square on its own colour.
add('assets/images/favicon.png', 48, 48, tileHtml(48, { square: true }), { opaque: true });
add('site/img/favicon.png', 64, 64, tileHtml(64, { square: true }), { opaque: true });
add('site/img/apple-touch-icon.png', 180, 180, tileHtml(180, { square: true, paw: 0.64 }), { opaque: true });
// The square alone (Logo, site island, intro), transparent around its corners.
add('assets/images/logo-mark.png', 240, 240, `<div style="width:240px;height:240px;display:grid;place-items:center">${tileHtml(240)}</div>`);
// Header logo of the homes, « compact » (founder's choice B of 30/12/2026): at 30 pt high, a 28 pt square with a fine
// edge, a 7 pt gap, then the name at 21 pt, weight 850 (drawn 8 ×: 1000 × 240, room left for the lift and the « Go »).
for (const night of [false, true]) {
  add(`assets/images/logo-header${night ? '-night' : ''}.png`, 1000, 240,
    `<div style="width:1000px;height:240px;display:flex;align-items:center;gap:56px;padding-left:8px;box-sizing:border-box">${tileHtml(224, { ring: true })}${wordmark(168, night, { weight: 850, tracking: -0.02 })}</div>`);
  // Entry screen logo: square above, name below (same 1548 × 1478 box as before).
  add(`assets/images/logo-welcome${night ? '-night' : ''}.png`, 1548, 1478,
    `<div style="width:1548px;height:1478px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:70px">${tileHtml(760, { shadow: true })}${wordmark(330, night)}</div>`);
}
// Site (final call) and e-mails: the stacked logo by day.
add('site/img/logo.webp', 1440, 1375, `<div style="width:1440px;height:1375px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:64px">${tileHtml(700, { shadow: true })}${wordmark(306, false)}</div>`);
add('site/img/email/logo.png', 480, 458, `<div style="width:480px;height:458px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px">${tileHtml(236)}${wordmark(102, false)}</div>`);
// Master files.
add('assets/brand/logo-4k.png', 3840, 3666, `<div style="width:3840px;height:3666px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:170px">${tileHtml(1860)}${wordmark(810, false)}</div>`);

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
for (const { file, w, h, html, opaque } of IMAGES) {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<!doctype html><html><body style="margin:0;background:transparent">${html}</body></html>`);
  await page.evaluate(() => document.fonts.ready);
  const out = path.join(root, file);
  const buf = await page.screenshot({ type: 'png', omitBackground: !opaque, clip: { x: 0, y: 0, width: w, height: h } });
  if (file.endsWith('.webp')) {
    // Chromium encodes the WebP itself (no image library in the project).
    const b64 = await page.evaluate(async (png) => {
      const img = new Image(); img.src = `data:image/png;base64,${png}`; await img.decode();
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.getContext('2d').drawImage(img, 0, 0);
      return c.toDataURL('image/webp', 0.92).split(',')[1];
    }, buf.toString('base64'));
    fs.writeFileSync(out, Buffer.from(b64, 'base64'));
  } else fs.writeFileSync(out, buf);
  console.log(file);
}
fs.writeFileSync(path.join(root, 'assets/brand/logo-mark.svg'), pawSvg(46, 46).replace(/width="46" height="46"/, 'width="460" height="460"') + '\n');
await browser.close();

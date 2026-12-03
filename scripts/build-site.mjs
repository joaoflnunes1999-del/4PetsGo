#!/usr/bin/env node
/**
 * Builds the 4petsgo.com home page in French (site/index.html), Portuguese, English, Spanish, German and Dutch
 * (site/<lang>/index.html) from site-src/index.template.html, site-src/i18n.mjs and site-src/i18n-more.mjs, then
 * zips site/ for Cloudflare.
 *   node scripts/build-site.mjs [zip-path]
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { fr, pt } = await import(resolve(root, 'site-src/i18n.mjs'));
const { en, es, de, nl } = await import(resolve(root, 'site-src/i18n-more.mjs'));
// Order of the language menu; each language named in its own language.
const LANGS = [
  { id: 'fr', dict: fr, label: 'Français', path: '/' },
  { id: 'en', dict: en, label: 'English', path: '/en/' },
  { id: 'de', dict: de, label: 'Deutsch', path: '/de/' },
  { id: 'es', dict: es, label: 'Español', path: '/es/' },
  { id: 'nl', dict: nl, label: 'Nederlands', path: '/nl/' },
  { id: 'pt', dict: pt, label: 'Português', path: '/pt/' },
];
const template = readFileSync(resolve(root, 'site-src/index.template.html'), 'utf8');

// Text values are HTML-escaped, except the few that carry inline markup (<em>) or attributes.
const RAW = new Set(['heroTitle', 'langItems', 'hreflangs']);
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function render(dict, name) {
  const missing = new Set();
  const html = template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (!(key in dict)) {
      missing.add(key);
      return '';
    }
    return RAW.has(key) ? dict[key] : esc(dict[key]);
  });
  if (missing.size) throw new Error(`${name}: missing ${[...missing].join(', ')}`);
  return html;
}

// Browsers keep landing.css and landing.js for an hour: each build names them with a fingerprint of their content
// (/landing.css?v=…), so a new page never runs with the old style (founder's report, 03/12/2026: the new header
// did not appear).
const fingerprint = (file) => createHash('sha256').update(readFileSync(resolve(root, 'site', file))).digest('hex').slice(0, 10);
const VERSIONED = ['landing.css', 'landing.js'].map((file) => ({ file, v: fingerprint(file) }));
const withVersions = (html) => VERSIONED.reduce((h, { file, v }) => h.replaceAll(`"/${file}"`, `"/${file}?v=${v}"`), html);

const hreflangs = [
  ...LANGS.map((l) => `<link rel="alternate" hreflang="${l.id}" href="https://4petsgo.com${l.path}">`),
  '<link rel="alternate" hreflang="x-default" href="https://4petsgo.com/">',
].join('\n  ');
for (const l of LANGS) {
  const langItems = LANGS.map(
    (o) => `<a role="menuitemradio" href="${o.path}" lang="${o.id}"${o.id === l.id ? ' aria-current="true"' : ''}><span>${o.label}</span><i aria-hidden="true"></i></a>`,
  ).join('\n            ');
  const dir = resolve(root, 'site', l.path.slice(1));
  mkdirSync(dir, { recursive: true });
  // App screenshots in the phones, in the page's language (the French ones at the root of img/app).
  const appImg = l.id === 'fr' ? '/img/app/' : `/img/app/${l.id}/`;
  // Links to the web app carry the page's language: the app opens in it (founder's request, 02/12/2026).
  const html = render({ ...l.dict, langItems, hreflangs, appImg }, l.id).replace(
    /https:\/\/4petsgo\.app\/[^"]*/g,
    (url) => `${url}${url.includes('?') ? '&' : '?'}lang=${l.id}`,
  );
  writeFileSync(resolve(dir, 'index.html'), withVersions(html));
}
console.log(`site home page written in ${LANGS.map((l) => l.id).join(', ')}`);

const zip = process.argv[2];
if (zip) {
  execFileSync('zip', ['-qr', resolve(zip), '.', '-x', '.*'], { cwd: resolve(root, 'site') });
  console.log(`zipped to ${zip}`);
}

#!/usr/bin/env node
/**
 * Builds the 4petsgo.com home page in French (site/index.html), Portuguese, English, Spanish, German, Italian and Dutch
 * (site/<lang>/index.html) from site-src/index.template.html, site-src/i18n.mjs and site-src/i18n-more.mjs, then
 * zips site/ for Cloudflare.
 *   node scripts/build-site.mjs [zip-path]
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { fr, pt } = await import(resolve(root, 'site-src/i18n.mjs'));
const { en, es, de, nl, it } = await import(resolve(root, 'site-src/i18n-more.mjs'));
// Order of the language menu; each language named in its own language.
const LANGS = [
  { id: 'fr', dict: fr, label: 'Français', path: '/' },
  { id: 'en', dict: en, label: 'English', path: '/en/' },
  { id: 'de', dict: de, label: 'Deutsch', path: '/de/' },
  { id: 'it', dict: it, label: 'Italiano', path: '/it/' },
  { id: 'es', dict: es, label: 'Español', path: '/es/' },
  { id: 'nl', dict: nl, label: 'Nederlands', path: '/nl/' },
  { id: 'pt', dict: pt, label: 'Português', path: '/pt/' },
];
const template = readFileSync(resolve(root, 'site-src/index.template.html'), 'utf8');

// Text values are HTML-escaped, except the few that carry inline markup (<em>) or attributes.
const RAW = new Set(['heroTitle', 'langItems', 'hreflangs', 'seoHead']);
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
// The same for every image of the page (founder's report, 05/12/2026: the new phone screenshot did not appear).
const imageVersions = (html) =>
  html.replace(/\/img\/[\w./-]+\.(?:webp|png|jpe?g|svg|gif)(?=[\s",)])/g, (path) =>
    existsSync(resolve(root, 'site', path.slice(1))) ? `${path}?v=${fingerprint(path.slice(1))}` : path,
  );
const withVersions = (html) => imageVersions(VERSIONED.reduce((h, { file, v }) => h.replaceAll(`"/${file}"`, `"/${file}?v=${v}"`), html));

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
  // Search engines (founder's report, 04/12/2026: Google did not know 4petsgo.com): the canonical address of each
  // language and who 4PetsGo is (schema.org Organization and WebSite).
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Organization', '@id': 'https://4petsgo.com/#org', name: '4PetsGo', url: 'https://4petsgo.com/', logo: 'https://4petsgo.com/img/logo.webp', areaServed: { '@type': 'Country', name: 'France' } },
      { '@type': 'WebSite', '@id': 'https://4petsgo.com/#site', name: '4PetsGo', url: 'https://4petsgo.com/', inLanguage: LANGS.map((x) => x.id), publisher: { '@id': 'https://4petsgo.com/#org' } },
    ],
  };
  const seoHead = [
    `<link rel="canonical" href="https://4petsgo.com${l.path}">`,
    '<meta name="robots" content="index, follow">',
    `<script type="application/ld+json">${JSON.stringify(ld)}</script>`,
  ].join('\n  ');
  // Links to the app pages (same domain since 06/12/2026) carry the page's language.
  const html = render({ ...l.dict, langItems, hreflangs, appImg, seoHead }, l.id).replace(
    /href="(\/(?:welcome|onboarding|auth)[^"]*)"/g,
    (_, url) => `href="${url}${url.includes('?') ? '&' : '?'}lang=${l.id}"`,
  );
  writeFileSync(resolve(dir, 'index.html'), withVersions(html));
}
console.log(`site home page written in ${LANGS.map((l) => l.id).join(', ')}`);

// robots.txt and sitemap.xml: every page, each home page with its language versions (hreflang).
const today = new Date().toISOString().slice(0, 10);
const alternates = LANGS.map((o) => `    <xhtml:link rel="alternate" hreflang="${o.id}" href="https://4petsgo.com${o.path}"/>`)
  .concat('    <xhtml:link rel="alternate" hreflang="x-default" href="https://4petsgo.com/"/>')
  .join('\n');
const LEGAL = ['/conditions.html', '/confidentialite.html', '/pt/termos.html', '/pt/privacidade.html'];
const urls = [
  ...LANGS.map((l) => `  <url>\n    <loc>https://4petsgo.com${l.path}</loc>\n    <lastmod>${today}</lastmod>\n    <priority>${l.id === 'fr' ? '1.0' : '0.9'}</priority>\n${alternates}\n  </url>`),
  ...LEGAL.map((p) => `  <url>\n    <loc>https://4petsgo.com${p}</loc>\n    <lastmod>${today}</lastmod>\n    <priority>0.3</priority>\n  </url>`),
];
writeFileSync(
  resolve(root, 'site', 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`,
);
writeFileSync(resolve(root, 'site', 'robots.txt'), 'User-agent: *\nAllow: /\n\nSitemap: https://4petsgo.com/sitemap.xml\n');
console.log('robots.txt and sitemap.xml written');

const zip = process.argv[2];
if (zip) {
  execFileSync('zip', ['-qr', resolve(zip), '.', '-x', '.*'], { cwd: resolve(root, 'site') });
  console.log(`zipped to ${zip}`);
}

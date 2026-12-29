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
const { CITIES, MIN_PRICE } = await import(resolve(root, 'site-src/cities.mjs'));
// Footer of every home page: links to the city pages (French), so search engines find them from the home page.
const CITY_TITLE = { fr: 'Pet sitter par ville', en: 'Pet sitters by city', de: 'Pet Sitter nach Stadt', it: 'Pet sitter per città', es: 'Pet sitter por ciudad', nl: 'Oppas per stad', pt: 'Pet sitter por cidade' };
const cityLinks = (lang) =>
  `<nav class="city-links" aria-label="${CITY_TITLE[lang]}"><strong>${CITY_TITLE[lang]}</strong>` +
  CITIES.map((c) => `<a href="/pet-sitter/${c.slug}/" lang="fr">Pet sitter ${c.name}</a>`).join('') +
  '</nav>';

// Text values are HTML-escaped, except the few that carry inline markup (<em>) or attributes.
const RAW = new Set(['heroTitle', 'langItems', 'hreflangs', 'seoHead', 'cityLinks']);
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
  const html = render({ ...l.dict, langItems, hreflangs, appImg, seoHead, cityLinks: cityLinks(l.id) }, l.id).replace(
    /href="(\/(?:welcome|onboarding|auth)[^"]*)"/g,
    (_, url) => `href="${url}${url.includes('?') ? '&' : '?'}lang=${l.id}"`,
  );
  writeFileSync(resolve(dir, 'index.html'), withVersions(html));
}
console.log(`site home page written in ${LANGS.map((l) => l.id).join(', ')}`);

// City pages (founder's request, 06/12/2026: rank on « pet sitter <ville> »): /pet-sitter/<slug>/, French only.
const cityTemplate = readFileSync(resolve(root, 'site-src/city.template.html'), 'utf8');
const byslug = Object.fromEntries(CITIES.map((c) => [c.slug, c]));
for (const c of CITIES) {
  const url = `https://4petsgo.com/pet-sitter/${c.slug}/`;
  const price = MIN_PRICE[c.country].label;
  const fill = (t) => t.replaceAll('{{minPrice}}', price);
  const generic = [
    ['Comment trouver un pet sitter à ' + c.name + ' avec 4PetsGo ?', "Créez votre compte et le profil de votre animal, indiquez vos dates et le service (garde, visite ou promenade), puis envoyez votre demande aux Pet Sitters disponibles près de chez vous. Vous comparez leurs réponses et confirmez celle qui vous convient."],
    ['Comment être sûr du Pet Sitter ?', "Chaque Pet Sitter a un profil avec son logement, son expérience et les avis laissés après chaque mission. Le paiement reste bloqué par 4PetsGo jusqu'à la fin de la mission, et vous échangez dans un chat dédié, sans donner votre numéro."],
    ['Devenir pet sitter à ' + c.name + ' : est-ce gratuit ?', "Oui. L'inscription est gratuite, sans abonnement ni frais d'entrée ; une petite commission n'est prélevée que lorsque vous êtes payé, et elle baisse à mesure que vous gagnez des Paw Points."],
  ];
  const faq = [...c.faq.map(([q, a]) => [q, fill(a)]), ...generic];
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'Service', name: `Pet sitting à ${c.name}`, serviceType: 'Pet sitting', provider: { '@type': 'Organization', '@id': 'https://4petsgo.com/#org', name: '4PetsGo', url: 'https://4petsgo.com/' }, areaServed: { '@type': 'City', name: c.name }, url, offers: { '@type': 'Offer', priceCurrency: c.country === 'CH' ? 'CHF' : 'EUR', price: (MIN_PRICE[c.country].cents / 100).toFixed(2), description: 'Prix minimum par jour et par animal, prix final fixé avec le Pet Sitter' } },
      { '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
      { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: '4PetsGo', item: 'https://4petsgo.com/' }, { '@type': 'ListItem', position: 2, name: `Pet sitter ${c.name}`, item: url }] },
    ],
  };
  const values = {
    title: `Pet sitter à ${c.name} : garde, visite et promenade | 4PetsGo`,
    description: `Trouvez un pet sitter de confiance à ${c.name} (${c.area}) : garde de chien ou de chat, visite à domicile, promenade. Prix fixé ensemble dès ${price} par jour, paiement sécurisé.`,
    url,
    name: c.name,
    area: c.area,
    price,
    intro: c.intro.map((t) => `<p>${esc(t)}</p>`).join('\n          '),
    places: c.places.map((t) => `<span>${esc(t)}</span>`).join(''),
    walks: esc(c.walks),
    local: esc(c.local),
    faq: faq.map(([q, a]) => `<details class="reveal"><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n        '),
    near: c.near.map((slug) => `<a class="near" href="/pet-sitter/${slug}/">Pet sitter à ${esc(byslug[slug].name)}</a>`).join(''),
    ld: JSON.stringify(ld).replace(/</g, '\\u003c'),
    cityLinks: cityLinks('fr'),
  };
  const html = cityTemplate
    .replace(/\{\{(\w+)\}\}/g, (_, k) => {
      if (!(k in values)) throw new Error(`city ${c.slug}: missing ${k}`);
      return ['intro', 'places', 'faq', 'near', 'ld', 'cityLinks'].includes(k) ? values[k] : esc(values[k]);
    })
    .replace(/href="(\/(?:welcome|onboarding|auth)[^"]*)"/g, (_, u) => `href="${u}${u.includes('?') ? '&' : '?'}lang=fr"`);
  const dir = resolve(root, 'site', 'pet-sitter', c.slug);
  mkdirSync(dir, { recursive: true });
  writeFileSync(resolve(dir, 'index.html'), withVersions(html));
}
console.log(`city pages written: ${CITIES.map((c) => c.slug).join(', ')}`);

// robots.txt and sitemap.xml: every page, each home page with its language versions (hreflang).
const today = new Date().toISOString().slice(0, 10);
const alternates = LANGS.map((o) => `    <xhtml:link rel="alternate" hreflang="${o.id}" href="https://4petsgo.com${o.path}"/>`)
  .concat('    <xhtml:link rel="alternate" hreflang="x-default" href="https://4petsgo.com/"/>')
  .join('\n');
const LEGAL = ['/conditions.html', '/confidentialite.html', '/cookies.html', '/charte.html', '/pt/termos.html', '/pt/privacidade.html', '/pt/cookies.html', '/pt/carta.html'];
const urls = [
  ...LANGS.map((l) => `  <url>\n    <loc>https://4petsgo.com${l.path}</loc>\n    <lastmod>${today}</lastmod>\n    <priority>${l.id === 'fr' ? '1.0' : '0.9'}</priority>\n${alternates}\n  </url>`),
  ...CITIES.map((c) => `  <url>\n    <loc>https://4petsgo.com/pet-sitter/${c.slug}/</loc>\n    <lastmod>${today}</lastmod>\n    <priority>0.8</priority>\n  </url>`),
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

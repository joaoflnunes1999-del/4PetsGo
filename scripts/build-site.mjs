#!/usr/bin/env node
/**
 * Builds the 4petsgo.com home page in French (site/index.html), Portuguese, English, Spanish, German, Italian and Dutch
 * (site/<lang>/index.html) from site-src/index.template.html, site-src/i18n.mjs and site-src/i18n-more.mjs, then
 * zips site/ for Cloudflare.
 *   node scripts/build-site.mjs [zip-path]
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { fr, pt } = await import(resolve(root, 'site-src/i18n.mjs'));
const { en, es, de, nl, it } = await import(resolve(root, 'site-src/i18n-more.mjs'));
const { GUIDES } = await import(resolve(root, 'site-src/guides.mjs'));
const { LEGAL_NOTICE, legalNoticeReady } = await import(resolve(root, 'site-src/legal-notice.mjs'));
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

// Mentions légales (legal review of 31/12/2026): written, linked from every footer and listed in the sitemap only
// once the founder has given every field (site-src/legal-notice.mjs); until then the page does not exist.
const NOTICE_READY = legalNoticeReady();
const NOTICE_LABEL = { fr: 'Mentions légales', pt: 'Aviso legal', en: 'Legal notice', es: 'Aviso legal', de: 'Impressum', nl: 'Juridische informatie', it: 'Note legali' };
// « Comment fonctionne 4PetsGo » (legal review of 31/12/2026): our role, statuses, fees, payment, insurance, search order; French only.
const HOW_LABEL = { fr: 'Comment fonctionne 4PetsGo', pt: 'Como funciona a 4PetsGo', en: 'How 4PetsGo works', es: 'Cómo funciona 4PetsGo', de: 'So funktioniert 4PetsGo', nl: 'Hoe 4PetsGo werkt', it: 'Come funziona 4PetsGo' };
const inFrench = (lang) => (lang === 'fr' ? '' : ' (in French)');
/** Footer links of the home, city and guide pages: how it works, then the legal notice once every field is given. */
const legalLinks = (lang) =>
  `<a href="/comment-ca-marche.html">${HOW_LABEL[lang]}${inFrench(lang)}</a>` +
  (NOTICE_READY ? `<a href="/mentions-legales.html">${NOTICE_LABEL[lang]}${inFrench(lang)}</a>` : '');
{
  const page = resolve(root, 'site', 'mentions-legales.html');
  if (NOTICE_READY) {
    const values = { ...LEGAL_NOTICE, updated: new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) };
    const esc0 = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const html = readFileSync(resolve(root, 'site-src/legal-notice.template.html'), 'utf8').replace(/\{\{(\w+)\}\}/g, (_, k) => {
      if (!(k in values)) throw new Error(`mentions-legales: missing ${k}`);
      return esc0(values[k]);
    });
    writeFileSync(page, html);
    console.log('mentions-legales.html written');
  } else {
    rmSync(page, { force: true });
    console.log('mentions-legales.html not written: fields missing in site-src/legal-notice.mjs');
  }
}
const { CITIES, MIN_PRICE } = await import(resolve(root, 'site-src/cities.mjs'));
// Footer of every home page: links to the city pages (French), so search engines find them from the home page.
const CITY_TITLE = { fr: 'Pet sitter par ville', en: 'Pet sitters by city', de: 'Pet Sitter nach Stadt', it: 'Pet sitter per città', es: 'Pet sitter por ciudad', nl: 'Oppas per stad', pt: 'Pet sitter por cidade' };
const cityLinks = (lang) =>
  `<nav class="city-links" aria-label="${CITY_TITLE[lang]}"><strong>${CITY_TITLE[lang]}</strong>` +
  CITIES.map((c) => `<a href="/pet-sitter/${c.slug}/" lang="fr">Pet sitter ${c.name}</a>`).join('') +
  '</nav>';

// Text values are HTML-escaped, except the few that carry inline markup (<em>) or attributes.
const RAW = new Set(['langItems', 'hreflangs', 'seoHead', 'cityLinks', 'guidesLink', 'legalLinks']);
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

// Address suggestions of the hero search (founder's request of 30/12/2026): the app's tested code (official
// directories through 4petsgo.com/api/geo, the launch zone, the rounded place of the link, the calendar of the dates),
// compiled into one script, site/address.js. The site is the production site: connected to the project (launch zone applies).
const SHARED = [
  'src/features/sitters/geo.ts',
  'src/features/sitters/cities.ts',
  'src/features/locale/countries.ts',
  'src/features/location/geoProxy.ts',
  'src/features/location/addressSearch.ts',
  'src/features/sitters/placeLink.ts',
  'src/features/calendar/calendar.ts',
];
const EXPOSED = ['MIN_QUERY', 'searchUrls', 'fromGeopf', 'fromGeoAdmin', 'fromPhoton', 'mergeSuggestions', 'reverseUrls', 'reverseFromGeopf', 'reverseFromGeoAdmin', 'reverseFromPhoton', 'nearestReverse', 'geoProxied', 'geoBase', 'searchQuery', 'placeName', 'monthGrid', 'shiftMonth', 'selectDay', 'rangeLength', 'addDays'];
const shared = SHARED.map((file) =>
  ts
    .transpileModule(readFileSync(resolve(root, file), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2019, module: ts.ModuleKind.ESNext } })
    .outputText.replace(/^import .*$/gm, '')
    .replace(/^export \{\};?$/gm, '')
    .replace(/^export /gm, ''),
).join('\n');
writeFileSync(
  resolve(root, 'site/address.js'),
  `// Generated by scripts/build-site.mjs from ${SHARED.join(', ')}: do not edit.\n` +
    `window.FPGAddress = (function () {\n'use strict';\nvar process = { env: { EXPO_PUBLIC_SUPABASE_URL: 'https://4petsgo.com' } };\n${shared}\nreturn { ${EXPOSED.join(', ')} };\n})();\n`,
);

// Browsers keep landing.css and landing.js for an hour: each build names them with a fingerprint of their content
// (/landing.css?v=…), so a new page never runs with the old style (founder's report, 03/12/2026: the new header
// did not appear).
const fingerprint = (file) => createHash('sha256').update(readFileSync(resolve(root, 'site', file))).digest('hex').slice(0, 10);
const VERSIONED = ['landing.css', 'landing.js', 'address.js'].map((file) => ({ file, v: fingerprint(file) }));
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
      { '@type': 'Organization', '@id': 'https://4petsgo.com/#org', name: '4PetsGo', url: 'https://4petsgo.com/', logo: 'https://4petsgo.com/img/logo.webp', areaServed: [ 'France','Switzerland','Liechtenstein','Luxembourg','Ireland','Germany','Netherlands','Belgium','Spain','Slovenia','Lithuania','Poland','Cyprus','Portugal','Croatia','Greece','Malta','Czechia','Slovakia','Estonia','Hungary','Romania','Latvia','Bulgaria','Denmark','Sweden','Austria','Finland','Italy' ].map((name) => ({ '@type': 'Country', name })) },
      { '@type': 'WebSite', '@id': 'https://4petsgo.com/#site', name: '4PetsGo', url: 'https://4petsgo.com/', inLanguage: LANGS.map((x) => x.id), publisher: { '@id': 'https://4petsgo.com/#org' } },
      // The questions of the page (customer-voice study, founder's approval of 30/12/2026), read by search engines and AI assistants.
      { '@type': 'FAQPage', inLanguage: l.id, mainEntity: [1, 2, 3, 4, 7, 8, 5, 6, 9].map((n) => ({ '@type': 'Question', name: l.dict[`q${n}`], acceptedAnswer: { '@type': 'Answer', text: l.dict[`a${n}`] } })) },
    ],
  };
  const seoHead = [
    `<link rel="canonical" href="https://4petsgo.com${l.path}">`,
    '<meta name="robots" content="index, follow">',
    `<script type="application/ld+json">${JSON.stringify(ld)}</script>`,
  ].join('\n  ');
  // Links to the app pages (same domain since 06/12/2026) carry the page's language.
  const html = render({ ...l.dict, langItems, hreflangs, appImg, seoHead, cityLinks: cityLinks(l.id), legalLinks: legalLinks(l.id), guidesLink: l.id === 'fr' ? '<p class="faq-guides reveal"><a href="/guides/">Plus de réponses dans nos guides ›</a></p>' : '' }, l.id).replace(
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
    ['Comment être sûr du Pet Sitter ?', "Chaque Pet Sitter a un profil avec son logement, son expérience et les avis laissés après chaque mission. Votre paiement est conservé par notre prestataire de paiement, Stripe, puis versé au Pet Sitter à la fin de la mission, et vous échangez dans un chat dédié, sans donner votre numéro."],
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
    legalLinks: legalLinks('fr'),
  };
  const html = cityTemplate
    .replace(/\{\{(\w+)\}\}/g, (_, k) => {
      if (!(k in values)) throw new Error(`city ${c.slug}: missing ${k}`);
      return ['intro', 'places', 'faq', 'near', 'ld', 'cityLinks', 'legalLinks'].includes(k) ? values[k] : esc(values[k]);
    })
    .replace(/href="(\/(?:welcome|onboarding|auth)[^"]*)"/g, (_, u) => `href="${u}${u.includes('?') ? '&' : '?'}lang=fr"`);
  const dir = resolve(root, 'site', 'pet-sitter', c.slug);
  mkdirSync(dir, { recursive: true });
  writeFileSync(resolve(dir, 'index.html'), withVersions(html));
}
console.log(`city pages written: ${CITIES.map((c) => c.slug).join(', ')}`);

// Guides (customer-voice study, plan and mock-up approved by the founder on 30/12/2026): /guides/ and one page per
// question, French only; each page is an Article with its FAQ for search engines and AI assistants.
const guideTemplate = readFileSync(resolve(root, 'site-src/guide.template.html'), 'utf8');
const guideBySlug = Object.fromEntries(GUIDES.map((g) => [g.slug, g]));
const guideNumber = (g) => String(GUIDES.indexOf(g) + 1).padStart(2, '0');
const crumbLd = (items) => ({ '@type': 'BreadcrumbList', itemListElement: items.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) });
function writeGuide(dirParts, page) {
  const values = { ...page, legalLinks: legalLinks('fr') };
  const html = guideTemplate
    .replace(/\{\{(\w+)\}\}/g, (_, k) => {
      if (!(k in values)) throw new Error(`guide ${dirParts.join('/')}: missing ${k}`);
      return ['main', 'ld', 'cityLinks', 'wide', 'legalLinks'].includes(k) ? values[k] : esc(values[k]);
    })
    .replace(/href="(\/(?:welcome|onboarding|auth)[^"]*)"/g, (_, u) => `href="${u}${u.includes('?') ? '&' : '?'}lang=fr"`);
  const dir = resolve(root, 'site', ...dirParts);
  mkdirSync(dir, { recursive: true });
  writeFileSync(resolve(dir, 'index.html'), withVersions(html));
}
const guidesUrl = 'https://4petsgo.com/guides/';
const guideLd = (graph) => JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');
writeGuide(['guides'], {
  title: 'Guides 4PetsGo : prix, première garde, annulation',
  description: 'Les vraies réponses avant de faire garder votre animal : combien ça coûte, la première fois, la nuit d’essai, l’annulation, devenir Pet Sitter.',
  url: guidesUrl,
  guidesCurrent: 'page',
  wide: ' g-wide',
  cityLinks: cityLinks('fr'),
  ld: guideLd([
    { '@type': 'CollectionPage', name: 'Guides 4PetsGo', url: guidesUrl, inLanguage: 'fr', publisher: { '@id': 'https://4petsgo.com/#org' }, mainEntity: { '@type': 'ItemList', itemListElement: GUIDES.map((g, i) => ({ '@type': 'ListItem', position: i + 1, name: g.title, url: `${guidesUrl}${g.slug}/` })) } },
    crumbLd([['4PetsGo', 'https://4petsgo.com/'], ['Guides', guidesUrl]]),
  ]),
  main: `    <div class="g-kicker">Guides</div>
    <h1>Avant de partir, les vraies réponses</h1>
    <p class="g-lead">Une question par page, la réponse dès la première ligne.</p>
    <div class="g-grid">
      ${GUIDES.map((g) => `<a class="g-card${g.sitter ? ' g-who' : ''}" href="/guides/${g.slug}/">${g.sitter ? '<span class="g-tag">Pet Sitters</span>' : ''}<span class="g-n">${guideNumber(g)}</span><h2>${esc(g.title)}</h2><p>${esc(g.short)}</p></a>`).join('\n      ')}
    </div>`,
});
for (const g of GUIDES) {
  const url = `${guidesUrl}${g.slug}/`;
  const updated = '2026-12-30';
  writeGuide(['guides', g.slug], {
    title: `${g.title} | Guides 4PetsGo`,
    description: g.description,
    url,
    guidesCurrent: 'false',
    wide: '',
    cityLinks: cityLinks('fr'),
    ld: guideLd([
      { '@type': 'Article', headline: g.title, description: g.description, abstract: g.answer.replace(/<[^>]+>/g, ''), inLanguage: 'fr', url, datePublished: updated, dateModified: updated, author: { '@id': 'https://4petsgo.com/#org' }, publisher: { '@id': 'https://4petsgo.com/#org' }, image: 'https://4petsgo.com/img/hug.webp' },
      { '@type': 'FAQPage', mainEntity: g.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
      crumbLd([['4PetsGo', 'https://4petsgo.com/'], ['Guides', guidesUrl], [g.title, url]]),
    ]),
    main: `    <nav class="g-crumb" aria-label="Fil d'Ariane"><a href="/guides/">Guides</a> <span aria-hidden="true">›</span> ${esc(g.title)}</nav>
    <div class="g-kicker">${esc(g.kicker)}</div>
    <h1>${esc(g.title)}</h1>
    <p class="g-answer">${g.answer}</p>
    ${g.sections.map((s) => `<h2>${esc(s.h)}</h2>\n    ${s.html}`).join('\n    ')}
    <h2>Questions liées</h2>
    ${g.faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n    ')}
    <div class="g-cta"><a class="g-btn magnet" href="${g.sitter ? '/onboarding/role' : '/'}">${g.sitter ? 'Devenir Pet Sitter gratuitement' : 'Trouver mon Pet Sitter'}</a><a class="g-more" href="/guides/">Tous les guides ›</a></div>
    <h2>À lire aussi</h2>
    <div class="g-next">${g.next.map((slug) => `<a href="/guides/${slug}/"><small>Guide ${guideNumber(guideBySlug[slug])}</small>${esc(guideBySlug[slug].title)}</a>`).join('')}</div>
    <p class="g-meta">Mis à jour le 30 décembre 2026 · Montants des <a href="/conditions.html">Conditions d’utilisation</a></p>`,
  });
}
console.log(`guides written: ${GUIDES.length}`);

// robots.txt and sitemap.xml: every page, each home page with its language versions (hreflang).
const today = new Date().toISOString().slice(0, 10);
const alternates = LANGS.map((o) => `    <xhtml:link rel="alternate" hreflang="${o.id}" href="https://4petsgo.com${o.path}"/>`)
  .concat('    <xhtml:link rel="alternate" hreflang="x-default" href="https://4petsgo.com/"/>')
  .join('\n');
const LEGAL = ['/comment-ca-marche.html', ...(NOTICE_READY ? ['/mentions-legales.html'] : []), '/conditions.html', '/confidentialite.html', '/cookies.html', '/charte.html', '/pt/termos.html', '/en/terms.html', '/es/condiciones.html', '/de/nutzungsbedingungen.html', '/nl/voorwaarden.html', '/it/condizioni.html', '/pt/privacidade.html', '/pt/cookies.html', '/pt/carta.html'];
const urls = [
  ...LANGS.map((l) => `  <url>\n    <loc>https://4petsgo.com${l.path}</loc>\n    <lastmod>${today}</lastmod>\n    <priority>${l.id === 'fr' ? '1.0' : '0.9'}</priority>\n${alternates}\n  </url>`),
  ...CITIES.map((c) => `  <url>\n    <loc>https://4petsgo.com/pet-sitter/${c.slug}/</loc>\n    <lastmod>${today}</lastmod>\n    <priority>0.8</priority>\n  </url>`),
  ...['', ...GUIDES.map((g) => `${g.slug}/`)].map((p) => `  <url>\n    <loc>https://4petsgo.com/guides/${p}</loc>\n    <lastmod>${today}</lastmod>\n    <priority>0.7</priority>\n  </url>`),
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

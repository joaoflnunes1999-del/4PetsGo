/**
 * The 4PetsGo brand kit for a designer or a marketing team (founder's request of 30/12/2026): the « Heure dorée »
 * colours (app by day and at night, site), the T3 logo in every version, the Solar icons with our dog and cat, the
 * photos we may use with their licences, the app screenshots, the captions in 7 languages and a short guide.
 *   node scripts/brand-kit.mjs [out.zip]     (default docs/brand/4PetsGo-identite-de-marque.zip)
 * Everything is copied or drawn from the project's own files: nothing is retouched. Left out on purpose: the demo
 * Pet Sitters' faces (strangers from Unsplash, never to be shown as real members) and the founder's address.
 */
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const outZip = path.resolve(process.argv[2] ?? path.join(root, 'docs/brand/4PetsGo-identite-de-marque.zip'));
const NAME = '4PetsGo-identite-de-marque';
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'brand-kit-'));
const kit = path.join(work, NAME);
const r = (...p) => path.join(root, ...p);
const k = (...p) => path.join(kit, ...p);
const copy = (from, to) => {
  fs.mkdirSync(path.dirname(k(to)), { recursive: true });
  fs.copyFileSync(r(from), k(to));
};
const write = (to, text) => {
  fs.mkdirSync(path.dirname(k(to)), { recursive: true });
  fs.writeFileSync(k(to), text);
};

// --- Colours ------------------------------------------------------------------------------------------------------
const COLORS = [
  { group: 'Identité', items: [
    ['Cacao', '#6B3A1E', 'Couleur de la marque : titres, liens, onglet actif, « vérifié »'],
    ['Cacao profond', '#55301A', 'Fin des dégradés cacao, état pressé'],
    ['Cacao clair', '#7A4526', 'Début des dégradés cacao (cartes Plus, Club, bande Pet Sitters du site)'],
    ['Crème du logo', '#F8EEDD', 'Carré du logo, « 4Pets » sur photo (site)'],
    ['Brun de la patte', '#3E2418', 'Patte du logo'],
    ['Brun du nom', '#2E1A10', '« 4Pets » du logo, de jour'],
  ] },
  { group: 'Action et récompenses', items: [
    ['Terracotta', '#B94C2E', 'La seule couleur des actions principales (boutons) ; « Go » du logo'],
    ['Terracotta texte', '#A2401F', 'Texte terracotta sur blanc'],
    ['Abricot', '#F2A88C', 'Terracotta de nuit ; « Go » sur la photo du site'],
    ['Abricot vif', '#E8896A', 'Début de la barre de progression ; « Go » du logo de nuit'],
    ['Verre terracotta', '#F8DED2', 'Fond des boutons secondaires'],
    ['Or', '#EFA43A', 'Récompenses seulement : étoiles, Paw Points, Plus, Club'],
    ['Or pâle', '#FFF1DA', 'Fond des sceaux dorés'],
  ] },
  { group: 'Sable et ivoire (jour)', items: [
    ['Ivoire', '#F7F4ED', 'Fond de l’application de jour'],
    ['Sable', '#F0C89A', 'Anneaux, surfaces douces, sections du site'],
    ['Sable clair', '#F1DFC7', 'Sections du site'],
    ['Sable très clair', '#F6EBDB', 'Surfaces douces, bulles de chat'],
    ['Sable foncé', '#C68B5E', 'Icônes sur sable'],
    ['Charbon chaud', '#2B211B', 'Texte principal'],
    ['Texte secondaire', '#76655A', 'Texte secondaire'],
    ['Filet', '#E9DFD2', 'Séparateurs, bordures'],
  ] },
  { group: 'Nuit', items: [
    ['Haut de nuit', '#4A2E1C', 'Haut du dégradé de nuit'],
    ['Milieu de nuit', '#2A1C13', 'Milieu du dégradé de nuit'],
    ['Fond de nuit', '#17110D', 'Fond de l’application la nuit'],
    ['Carte de nuit', '#221A14', 'Cartes la nuit'],
    ['Sable de nuit', '#F2C9A0', 'Titres et sélection la nuit'],
    ['Texte de nuit', '#F1E6DA', 'Texte principal la nuit'],
    ['Crème du nom de nuit', '#FEF7EA', '« 4Pets » du logo de nuit'],
  ] },
  { group: 'Site 4petsgo.com', items: [
    ['Vert forêt', '#193F35', 'Uniquement le mot « Pet Sitters » du titre du site'],
  ] },
];
const GRADIENTS = [
  ['Cacao (cartes Plus, Club, pied de page du site)', ['#7A4526', '#6B3A1E', '#55301A']],
  ['En-tête d’inscription, jour', ['#F1CFA4', '#F6E4CB', '#F7F4ED']],
  ['En-tête d’inscription, nuit', ['#4A2E1C', '#2A1C13', '#17110D']],
];
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

write('02-couleurs/palette.json', JSON.stringify({
  name: '4PetsGo « Heure dorée »',
  colors: COLORS.flatMap((g) => g.items.map(([name, hex, use]) => ({ group: g.group, name, hex, rgb: rgb(hex), use }))),
  gradients: GRADIENTS.map(([name, stops]) => ({ name, stops })),
}, null, 2));
write('02-couleurs/palette.css', `/* 4PetsGo « Heure dorée » */\n:root {\n${COLORS.flatMap((g) => g.items.map(([n, h]) => `  --fpg-${slug(n)}: ${h};`)).join('\n')}\n}\n`);
write('02-couleurs/palette.txt', COLORS.map((g) => `${g.group}\n${g.items.map(([n, h, u]) => `  ${h}  RGB ${rgb(h).join(', ')}  ${n} : ${u}`).join('\n')}`).join('\n\n') + `\n\nDégradés (haut-gauche → bas-droite)\n${GRADIENTS.map(([n, s]) => `  ${s.join(' → ')}  ${n}`).join('\n')}\n`);

const paletteHtml = `<!doctype html><meta charset="utf-8"><style>
body{margin:0;padding:56px;font-family:Inter,-apple-system,sans-serif;background:#F7F4ED;color:#2B211B;width:1488px}
h1{font-weight:900;font-size:44px;margin:0 0 6px;color:#6B3A1E;letter-spacing:-.02em}p.s{margin:0 0 36px;color:#76655A;font-size:18px}
h2{font-size:20px;margin:30px 0 14px;color:#6B3A1E}.row{display:flex;flex-wrap:wrap;gap:16px}
.c{width:226px;border-radius:18px;background:#fff;overflow:hidden;box-shadow:0 1px 0 #E9DFD2}.sw{height:110px}
.t{padding:12px 14px 14px;font-size:13px;line-height:1.35}.t b{display:block;font-size:15px}.t code{font-size:13px;color:#46382F}
.g{height:90px;border-radius:18px;margin-bottom:6px}.gl{font-size:14px;color:#46382F;margin-bottom:16px}
</style><h1>4PetsGo · « Heure dorée »</h1><p class="s">Couleurs de l’application (jour et nuit) et du site 4petsgo.com</p>
${COLORS.map((g) => `<h2>${g.group}</h2><div class="row">${g.items.map(([n, h, u]) => `<div class="c"><div class="sw" style="background:${h}"></div><div class="t"><b>${n}</b><code>${h} · RGB ${rgb(h).join(', ')}</code><br>${u}</div></div>`).join('')}</div>`).join('')}
<h2>Dégradés</h2>${GRADIENTS.map(([n, s]) => `<div class="g" style="background:linear-gradient(135deg,${s.join(',')})"></div><div class="gl">${n} · ${s.join(' → ')}</div>`).join('')}`;

// --- Logo ---------------------------------------------------------------------------------------------------------
const mark = fs.readFileSync(r('assets/brand/logo-mark.svg'), 'utf8');
write('01-logo/symbole-patte.svg', mark);
write('01-logo/symbole-patte-blanc.svg', mark.replace(/fill="#[0-9A-Fa-f]{6}"/g, 'fill="#FFFFFF"').replace(/stroke="#[0-9A-Fa-f]{6}"/g, 'stroke="#FFFFFF"'));
const inner = mark.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
write('01-logo/symbole-tuile-creme.svg', `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 46 46"><rect width="46" height="46" rx="10.35" fill="#F8EEDD"/><g transform="translate(5.5 5.5) scale(0.76)">${inner}</g></svg>`);
copy('assets/brand/logo-4k.png', '01-logo/logo-complet-4k.png');
copy('assets/images/logo-header.png', '01-logo/logo-horizontal-jour.png');
copy('assets/images/logo-header-night.png', '01-logo/logo-horizontal-nuit.png');
copy('assets/images/logo-welcome.png', '01-logo/logo-vertical-jour.png');
copy('assets/images/logo-welcome-night.png', '01-logo/logo-vertical-nuit.png');
copy('assets/images/logo-mark.png', '01-logo/symbole-patte.png');
copy('assets/images/icon.png', '01-logo/icone-application-1024.png');
copy('assets/images/android-icon-monochrome.png', '01-logo/symbole-blanc.png');
copy('site/img/apple-touch-icon.png', '01-logo/apple-touch-icon-180.png');
copy('site/img/favicon.png', '01-logo/favicon-64.png');

// --- Icons --------------------------------------------------------------------------------------------------------
const iconSrc = fs.readFileSync(r('src/components/ui/icons.generated.ts'), 'utf8');
const start = iconSrc.indexOf('{', iconSrc.indexOf('ICON_SVGS'));
const ICONS = new Function(`return ${iconSrc.slice(start, iconSrc.indexOf('\n}', start) + 2)}`)(); // the generated file's own object literal
const brandMarks = new Set(['google', 'apple', 'microsoft-outlook', 'outlook']);
const iconNames = Object.keys(ICONS).filter((n) => !brandMarks.has(n)).sort();
for (const n of iconNames) write(`03-icones/svg/${n}.svg`, ICONS[n].replace(/currentColor/g, '#6B3A1E'));
write('03-icones/LICENCES.txt', `Icônes de l'application 4PetsGo
- Solar (Linear, Bold, Bold Duotone) © 480 Design, licence CC BY 4.0 : https://creativecommons.org/licenses/by/4.0/
  Mention à garder dans tout document public qui les utilise : « Icônes Solar par 480 Design (CC BY 4.0) ».
- Le chien et le chat : dessinés pour 4PetsGo dans le même trait que Solar (à nous).
- La main qui dit bonjour (hand-waving) : Phosphor, licence MIT.
- Les marques Google, Apple et Outlook ne sont pas incluses : on ne les utilise que dans leurs boutons de connexion.
Couleur des fichiers : cacao #6B3A1E (traits de 1,5 pt sur une grille de 24) ; changez la couleur librement dans la palette.
`);
const iconsHtml = `<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:48px;background:#F7F4ED;font-family:Inter,-apple-system,sans-serif;width:1504px}
h1{margin:0 0 28px;color:#6B3A1E;font-weight:900;font-size:36px}.g{display:grid;grid-template-columns:repeat(10,1fr);gap:12px}
.i{background:#fff;border-radius:14px;padding:16px 6px 10px;text-align:center;font-size:11px;color:#76655A}.i svg{width:36px;height:36px;display:block;margin:0 auto 8px}</style>
<h1>Icônes 4PetsGo · Solar Linear + nos animaux</h1><div class="g">${iconNames.map((n) => `<div class="i">${ICONS[n].replace(/currentColor/g, '#6B3A1E')}${n}</div>`).join('')}</div>`;

// --- Photos -------------------------------------------------------------------------------------------------------
const PHOTO_DIRS = [
  ['assets/images/welcome', '04-photos/accueil-app'],
  ['assets/images/intro', '04-photos/presentation-app'],
  ['assets/images/tips', '04-photos/conseils-et-offres'],
  ['assets/images/signup', '04-photos/inscription'],
  ['assets/images/species', '04-photos/especes'],
];
for (const [from, to] of PHOTO_DIRS) {
  for (const f of fs.readdirSync(r(from))) copy(path.join(from, f), path.join(to, f === 'CREDITS.md' ? 'LICENCES-ET-SOURCES.md' : f));
}
for (const f of ['hug.webp', 'suitcase-dog-2400.webp', 'sitter-prices.webp', 'sitter-paid.webp', 'golden.webp', 'street-4800.webp', 'svc-boarding.webp', 'svc-home.webp', 'svc-visit.webp', 'svc-walk.webp']) {
  copy(path.join('site/img', f), path.join('04-photos/site', f));
}
copy('site/img/CREDITS.md', '04-photos/site/LICENCES-ET-SOURCES.md');
write('04-photos/A-LIRE.txt', `Photos de 4PetsGo
- Chaque dossier a son fichier LICENCES-ET-SOURCES.md : source et licence de chaque photo.
- Unsplash : usage libre, commercial compris, sans attribution obligatoire (licence Unsplash).
- « Generated with Canva AI » : images créées pour 4PetsGo avec Canva AI, à utiliser selon les conditions de Canva.
- Règle de la marque : aucune photo n'est retouchée (ni filtre, ni recadrage trompeur, ni ajout).
- Ne montrez jamais ces personnes comme de vrais membres, Pet Sitters ou clients de 4PetsGo, et n'inventez ni avis ni prix.
- Les visages des Pet Sitters de démonstration de l'application ne sont pas fournis pour cette raison.
`);

// --- App screenshots ----------------------------------------------------------------------------------------------
for (const f of fs.readdirSync(r('site/img/app'))) {
  const from = path.join('site/img/app', f);
  if (fs.statSync(r(from)).isDirectory()) for (const g of fs.readdirSync(r(from))) copy(path.join(from, g), path.join('05-captures-app', f, g));
  else copy(from, path.join('05-captures-app', f));
}

// --- Captions -----------------------------------------------------------------------------------------------------
const { fr, pt } = await import(r('site-src/i18n.mjs'));
const { en, es, de, nl, it } = await import(r('site-src/i18n-more.mjs'));
const LANGS = [['Français', fr], ['Português', pt], ['English', en], ['Español', es], ['Deutsch', de], ['Nederlands', nl], ['Italiano', it]];
const KEYS = [['Promesse', 'f1Title'], ['Prix', 'f2Title'], ['Nouvelles', 'f3Title'], ['Simplicité', 'howTitle'], ['Garde', 'svc1Tag'], ['Visite', 'svc2Tag'], ['Promenade', 'svc3Tag'], ['Sécurité', 'safeTitle'], ['Fin de page', 'finalTitle'], ['Signature', 'footerTag'], ['Pays', 'europeChip'], ['Prix d’appel', 'heroPrice'], ['Description', 'description']];
write('06-textes/legendes.md', `# 4PetsGo · légendes et textes (7 langues)

Textes déjà publiés sur 4petsgo.com et dans l'application. Le français est la langue source.

## Les légendes de l'application (français)
- Owner Club : « Partez l'esprit léger »
- Pet Sitters : « Vous décidez de vos prix » (dans les posts et les publicités, jamais de promesse de gain : les régies peuvent refuser l'annonce)
- « Votre animal entre de bonnes pattes »

${LANGS.map(([name, t]) => `## ${name}\n${KEYS.map(([label, key]) => `- **${label}** : ${t[key]}`).join('\n')}`).join('\n\n')}
`);

// --- Guide --------------------------------------------------------------------------------------------------------
const sw = (h) => `<span style="display:inline-block;width:14px;height:14px;border-radius:4px;background:${h};vertical-align:-2px;border:1px solid #0001"></span>`;
const guide = `<!doctype html><html lang="fr"><meta charset="utf-8"><title>4PetsGo · Identité de marque</title><style>
@page{size:A4;margin:18mm 16mm}body{font-family:Inter,-apple-system,sans-serif;color:#2B211B;line-height:1.5;font-size:11.5pt;max-width:780px;margin:auto;padding:24px}
h1{color:#6B3A1E;font-weight:900;font-size:30pt;letter-spacing:-.02em;margin:0}h2{color:#6B3A1E;font-size:16pt;margin:28px 0 8px;break-after:avoid}
h3{font-size:12pt;margin:16px 0 4px}.lead{color:#76655A;font-size:13pt;margin:4px 0 22px}table{border-collapse:collapse;width:100%;font-size:10.5pt}
td,th{border-bottom:1px solid #E9DFD2;padding:6px 8px;text-align:left;vertical-align:top}th{color:#6B3A1E}.hero{display:flex;gap:24px;align-items:center;margin:10px 0 22px}
.hero img{height:96px}.box{background:#F6EBDB;border-radius:14px;padding:12px 16px;margin:10px 0}ul{margin:4px 0 8px;padding-left:20px}code{font-size:10pt}
</style>
<div class="hero"><img src="01-logo/logo-vertical-jour.png" alt="4PetsGo"><div><h1>Identité de marque</h1><div class="lead">Guide court pour les designers et l’équipe marketing · décembre 2026</div></div></div>

<h2>1. Ce que nous faisons</h2>
<p><b>4PetsGo</b> met en relation les propriétaires d’animaux (les <b>Owners</b>) avec des <b>Pet Sitters</b> de confiance près de chez eux, dans l’<b>Union européenne</b> et en <b>Suisse</b> : garde chez le Pet Sitter, visites à domicile et promenades. Le prix se fixe ensemble, et l’Owner reçoit des nouvelles à chaque étape (récit de la première nuit, photos, chat).</p>
<ul><li><b>Pour les Owners</b> : la tranquillité. Abonnement <b>Owner Club</b> (frais réduits, annulation remboursée, couronne dorée).</li>
<li><b>Pour les Pet Sitters</b> : un revenu près de chez eux, quand ils veulent. Abonnement <b>4PetsGo Plus</b> (0 % de commission, visibilité, statistiques).</li></ul>
<div class="box"><b>Promesse</b> : « Des Pet Sitters de confiance, près de chez vous. » · <b>Piliers</b> : la confiance, le juste prix fixé ensemble, des nouvelles à chaque étape.</div>

<h2>2. Ton</h2>
<ul><li>Chaleureux, simple, rassurant ; phrases courtes. On vouvoie (« vous »).</li>
<li>Toujours <b>4PetsGo</b> en un mot (jamais « 4 Pets Go »), <b>Pet Sitter</b> avec deux majuscules, <b>Owner Club</b>, <b>4PetsGo Plus</b>, <b>Paw Points</b>.</li>
<li>Pas d’émoji dans l’application ; pas de faux avis, de faux prix ni de faux membres ; « dès 8,50 € par jour » est le vrai prix minimum en France.</li>
<li>Pays servis : l’Union européenne et la Suisse (Liechtenstein compris). Ne promettez pas d’autres pays.</li></ul>

<h2>3. Logo (T3)</h2>
<p>Une patte brune avec trois traits de mouvement terracotta, dans un carré crème ; « 4Pets » brun, « Go » terracotta (police <b>Inter Black</b>, SIL Open Font License).</p>
<table><tr><th>Fichier (01-logo)</th><th>Usage</th></tr>
<tr><td>logo-complet-4k.png</td><td>Maître en très haute définition</td></tr>
<tr><td>logo-horizontal-jour / -nuit.png</td><td>En-têtes, bandeaux (nuit = « 4Pets » crème et « Go » abricot, sur fond sombre)</td></tr>
<tr><td>logo-vertical-jour / -nuit.png</td><td>Affiches, écrans d’accueil</td></tr>
<tr><td>symbole-patte (.svg / .png), symbole-tuile-creme.svg</td><td>Le symbole seul : avatar, tampon, petites tailles</td></tr>
<tr><td>symbole-patte-blanc.svg, symbole-blanc.png</td><td>Sur photo ou fond foncé</td></tr>
<tr><td>icone-application-1024.png, apple-touch-icon, favicon</td><td>Icône de l’application et du site</td></tr></table>
<ul><li>Espace libre autour du logo : au moins la hauteur d’un doigt de la patte de chaque côté.</li>
<li>Taille minimale : 24 px de haut pour le logo horizontal, 16 px pour le symbole.</li>
<li>Interdit : changer les couleurs (hors version blanche), déformer, ajouter une ombre ou un contour, poser le logo de jour sur un fond sombre.</li></ul>

<h2>4. Couleurs « Heure dorée »</h2>
<p>La lumière chaude d’une fin de journée : cacao, sable et ivoire, avec le terracotta pour agir et l’or pour récompenser. Tous les codes sont dans <code>02-couleurs</code> (planche, JSON, CSS, texte).</p>
<table><tr><th>Rôle</th><th>Couleur</th></tr>
<tr><td>Identité, titres, liens</td><td>${sw('#6B3A1E')} Cacao #6B3A1E</td></tr>
<tr><td>La seule action principale (boutons)</td><td>${sw('#B94C2E')} Terracotta #B94C2E</td></tr>
<tr><td>Récompenses seulement (étoiles, Paw Points, Plus, Club)</td><td>${sw('#EFA43A')} Or #EFA43A</td></tr>
<tr><td>Fonds de jour</td><td>${sw('#F7F4ED')} Ivoire #F7F4ED · ${sw('#F0C89A')} Sable #F0C89A · ${sw('#F6EBDB')} #F6EBDB</td></tr>
<tr><td>Texte</td><td>${sw('#2B211B')} Charbon chaud #2B211B · ${sw('#76655A')} #76655A</td></tr>
<tr><td>Nuit</td><td>${sw('#17110D')} #17110D · ${sw('#221A14')} cartes #221A14 · ${sw('#F2C9A0')} sable de nuit #F2C9A0 · ${sw('#F2A88C')} abricot #F2A88C</td></tr>
<tr><td>Site : le mot « Pet Sitters » du titre</td><td>${sw('#193F35')} Vert forêt #193F35 (le seul vert de la marque)</td></tr></table>
<p>Contrastes vérifiés (WCAG AA) pour le texte. Pas d’ombre derrière un texte.</p>

<h2>5. Typographie</h2>
<ul><li>Interface et site : police système (San Francisco sur Apple, Segoe UI, Inter, Roboto), titres resserrés (−0,02 em).</li>
<li>Logo : Inter Black. Pour les supports imprimés, <b>Inter</b> (gratuite, rsms.me/inter) remplace la police système.</li></ul>

<h2>6. Icônes</h2>
<p><b>Solar Linear</b> (480 Design, CC BY 4.0) : traits de 1,5 pt, extrémités arrondies, formes fermées ; l’icône active est pleine (Solar Bold). Le <b>chien</b> et le <b>chat</b> sont dessinés pour 4PetsGo dans le même trait. Fichiers SVG et planche dans <code>03-icones</code>, avec la mention de licence à garder.</p>

<h2>7. Photos</h2>
<ul><li>De vraies scènes, lumière chaude, animaux heureux et proches de leurs humains ; jamais retouchées.</li>
<li>Chaque dossier de <code>04-photos</code> indique la source et la licence (Unsplash ou Canva AI).</li>
<li>Ne présentez jamais une personne photographiée comme un vrai membre de 4PetsGo.</li></ul>

<h2>8. Formes et mouvement</h2>
<ul><li>Coins arrondis concentriques : un élément dans un autre a le rayon extérieur moins l’espace qui les sépare, jamais moins de 8 px ; boutons en pilule.</li>
<li>Ce qui apparaît part de 96 % de sa taille et transparent ; un bouton pressé descend à 97 % ; ressorts doux, sans rebond excessif.</li></ul>

<h2>9. Contenu du dossier</h2>
<table><tr><td>01-logo</td><td>Toutes les versions du logo</td></tr><tr><td>02-couleurs</td><td>Planche (PDF, PNG), codes (JSON, CSS, TXT)</td></tr>
<tr><td>03-icones</td><td>${iconNames.length} icônes SVG, planche, licences</td></tr><tr><td>04-photos</td><td>Photos de l’application et du site, avec licences</td></tr>
<tr><td>05-captures-app</td><td>Écrans de l’application dans les 7 langues</td></tr><tr><td>06-textes</td><td>Légendes et textes publiés, en 7 langues</td></tr></table>
<p style="color:#76655A;font-size:10pt;margin-top:24px">« 4PetsGo » est une marque déposée à l’INPI (n° 5328769, classes 9, 35, 42, 45). Contact : 4petsgo@gmail.com.</p>
</html>`;
write('00-GUIDE-DE-MARQUE.html', guide);
write('LEIA-ME.txt', `Kit de identidade da 4PetsGo (para designers e marketing)
00-GUIDE-DE-MARQUE.pdf  guia curto (em francês): o que fazemos, tom, logótipo, cores, tipografia, ícones, fotos
01-logo                 todas as versões do logótipo T3 (dia, noite, branco, símbolo, ícone da app)
02-couleurs             paleta « Heure dorée » (folha em PDF/PNG e códigos JSON, CSS, TXT)
03-icones               ícones Solar Linear + o cão e o gato desenhados para a 4PetsGo (SVG), com a licença
04-photos               fotos da app e do site, com a fonte e a licença de cada uma
05-captures-app         ecrãs da app nas 7 línguas
06-textes               legendas e textos já publicados, nas 7 línguas
Regras: nenhuma foto retocada, nenhum membro, avaliação ou preço inventado, países servidos: União Europeia e Suíça.
`);

// --- Render sheets and the guide PDF, then zip ---------------------------------------------------------------------
const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 2 });
for (const [html, png, pdf] of [[paletteHtml, '02-couleurs/palette.png', '02-couleurs/palette.pdf'], [iconsHtml, '03-icones/planche-icones.png', null]]) {
  const file = k(png.replace(/\.png$/, '.tmp.html'));
  fs.writeFileSync(file, html);
  await page.goto('file://' + file);
  await page.screenshot({ path: k(png), fullPage: true });
  if (pdf) {
    const h = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.pdf({ path: k(pdf), width: '1600px', height: `${h + 2}px`, printBackground: true, pageRanges: '1' });
  }
  fs.rmSync(file);
}
await page.goto('file://' + k('00-GUIDE-DE-MARQUE.html'));
await page.pdf({ path: k('00-GUIDE-DE-MARQUE.pdf'), format: 'A4', printBackground: true });
await browser.close();

fs.mkdirSync(path.dirname(outZip), { recursive: true });
fs.rmSync(outZip, { force: true });
execFileSync('zip', ['-qr', outZip, NAME], { cwd: work });
fs.rmSync(work, { recursive: true, force: true });
console.log(`brand kit: ${outZip} (${(fs.statSync(outZip).size / 1e6).toFixed(1)} MB)`);

#!/usr/bin/env node
/**
 * Builds the 4petsgo.com home page in French (site/index.html) and Portuguese (site/pt/index.html)
 * from site-src/index.template.html and site-src/i18n.mjs, then zips site/ for Cloudflare.
 *   node scripts/build-site.mjs [zip-path]
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { fr, pt } = await import(resolve(root, 'site-src/i18n.mjs'));
const template = readFileSync(resolve(root, 'site-src/index.template.html'), 'utf8');

// Text values are HTML-escaped, except the few that carry inline markup (<em>) or attributes.
const RAW = new Set(['heroTitle', 'frCurrent', 'ptCurrent']);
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

writeFileSync(resolve(root, 'site/index.html'), render(fr, 'fr'));
mkdirSync(resolve(root, 'site/pt'), { recursive: true });
writeFileSync(resolve(root, 'site/pt/index.html'), render(pt, 'pt'));
console.log('site/index.html and site/pt/index.html written');

const zip = process.argv[2];
if (zip) {
  execFileSync('zip', ['-qr', resolve(zip), '.', '-x', '.*'], { cwd: resolve(root, 'site') });
  console.log(`zipped to ${zip}`);
}

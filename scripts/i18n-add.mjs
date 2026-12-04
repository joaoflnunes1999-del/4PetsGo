#!/usr/bin/env node
/**
 * Adds interface sentences to the six translation files at once (keys missing from a file only).
 *   node scripts/i18n-add.mjs <file.json>   with [{ "fr": "…", "pt": "…", "en": "…", "es": "…", "de": "…", "nl": "…", "it": "…" }, …]
 * Each sentence goes just before the closing "};" of src/i18n/<lang>.ts; the languages test then checks the keys.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const items = JSON.parse(readFileSync(process.argv[2], 'utf8'));
for (const lang of ['pt', 'en', 'es', 'de', 'nl', 'it']) {
  const file = resolve(root, `src/i18n/${lang}.ts`);
  let src = readFileSync(file, 'utf8');
  const lines = [];
  for (const it of items) {
    if (!it[lang]) throw new Error(`${lang} missing for: ${it.fr}`);
    if (src.includes(`${JSON.stringify(it.fr)}:`) || src.includes(`'${it.fr.replace(/'/g, "\\'")}':`)) continue;
    lines.push(`  ${JSON.stringify(it.fr)}: ${JSON.stringify(it[lang])},`);
  }
  const end = src.lastIndexOf('};');
  src = src.slice(0, end) + lines.join('\n') + (lines.length ? '\n' : '') + src.slice(end);
  writeFileSync(file, src);
  console.log(`${lang}: +${lines.length}`);
}

#!/usr/bin/env node
/**
 * Copies the web app's runtime libraries into public/vendor/, so the web app serves them from its own domain (no CDN):
 *  * MapLibre GL JS (npm `maplibre-gl`, version pinned in package.json) → public/vendor/maplibre/, loaded only by
 *    the search map;
 *  * the ZXing QR reader (npm `zxing-wasm`, via `barcode-detector`) → public/vendor/zxing/, loaded only by the
 *    mission QR code scanner in browsers without a built-in reader (src/lib/qrReader.web.ts, 09/12/2026).
 * Run by `postinstall` and by build-web-app.
 */
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const copy = (name, from, to, files, license) => {
  if (!existsSync(resolve(root, from))) {
    console.log(`${name} not installed: skipped`);
    return;
  }
  mkdirSync(resolve(root, to), { recursive: true });
  for (const f of files) copyFileSync(resolve(root, from, f), resolve(root, to, f));
  copyFileSync(resolve(root, license), resolve(root, to, 'LICENSE.txt'));
  console.log(`${name} copied to ${to}`);
};
copy('MapLibre', 'node_modules/maplibre-gl/dist', 'public/vendor/maplibre', ['maplibre-gl.mjs', 'maplibre-gl-worker.mjs', 'maplibre-gl.css'], 'node_modules/maplibre-gl/LICENSE.txt');
copy('ZXing', 'node_modules/zxing-wasm/dist/reader', 'public/vendor/zxing', ['zxing_reader.wasm'], 'node_modules/zxing-wasm/LICENSE');
// Web beta: the Liquid Glass UI kit's Tailwind CSS (scripts/glass-css.mjs).
await import('./glass-css.mjs');

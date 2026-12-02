#!/usr/bin/env node
/**
 * Copies MapLibre GL JS (npm `maplibre-gl`, version pinned in package.json) into public/vendor/maplibre/, so the web
 * app serves it from its own domain (no CDN). The search map loads it only when it is shown. Run by `postinstall`
 * and by build-web-app.
 */
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const from = resolve(root, 'node_modules/maplibre-gl/dist');
const to = resolve(root, 'public/vendor/maplibre');
if (!existsSync(from)) {
  console.log('maplibre-gl not installed: skipped');
  process.exit(0);
}
mkdirSync(to, { recursive: true });
for (const f of ['maplibre-gl.mjs', 'maplibre-gl-worker.mjs', 'maplibre-gl.css']) copyFileSync(resolve(from, f), resolve(to, f));
copyFileSync(resolve(root, 'node_modules/maplibre-gl/LICENSE.txt'), resolve(to, 'LICENSE.txt'));
console.log('MapLibre copied to public/vendor/maplibre');

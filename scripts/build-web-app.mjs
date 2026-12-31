#!/usr/bin/env node
/**
 * Builds the web version of the app (real accounts: reads EXPO_PUBLIC_* from .env), checks the bundle holds no
 * secret key, and zips it for Cloudflare (Workers static assets, "New deployment").
 *   node scripts/build-web-app.mjs <out-dir> [zip-path] [--with-site]
 * --with-site (06/12/2026, app and site on https://4petsgo.com): the site (scripts/build-site.mjs) is added at the
 * root, the app's page becomes app.html, served by the Worker for every app route (deploy with --spa-index=/app.html).
 * Every path the app does not know as a file is served 404.html, a copy of index.html (single-page app, Expo Router);
 * the icon fonts move from assets/node_modules to assets/vendor (Cloudflare refuses node_modules folders).
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const withSite = args.includes('--with-site');
const [outArg, zipArg] = args.filter((a) => !a.startsWith('--'));
if (!outArg) throw new Error('usage: node scripts/build-web-app.mjs <out-dir> [zip-path]');
const out = resolve(outArg);

const env = existsSync(resolve(root, '.env')) ? readFileSync(resolve(root, '.env'), 'utf8') : '';
if (!/EXPO_PUBLIC_SUPABASE_URL=\S+/.test(env) || !/EXPO_PUBLIC_SUPABASE_ANON_KEY=\S+/.test(env)) {
  throw new Error('.env must hold EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY (public values) for real accounts');
}

rmSync(out, { recursive: true, force: true });
// No EXPO_PUBLIC_DEMO: the demo tools and demo Pet Sitters stay out of the real app.
// Build id: written to version.json and embedded in the app, so an open tab knows when a newer version is online.
const buildId = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
const buildEnv = { ...process.env, EXPO_OFFLINE: '1', EXPO_PUBLIC_BUILD_ID: buildId };
delete buildEnv.EXPO_PUBLIC_DEMO;
// MapLibre (search map) and the ZXing QR reader are served from the app's own domain: public/vendor.
execFileSync('node', ['scripts/vendor-web.mjs'], { cwd: root, stdio: 'inherit' });
execFileSync('npx', ['expo', 'export', '-p', 'web', '--output-dir', out], { cwd: root, stdio: 'inherit', env: buildEnv });

// Cloudflare refuses uploads with a `node_modules` folder (the icon fonts land in assets/node_modules):
// move them to assets/vendor and rewrite the references in the bundles.
const nm = resolve(out, 'assets/node_modules');
if (existsSync(nm)) {
  renameSync(nm, resolve(out, 'assets/vendor'));
  const walk = (dir) =>
    readdirSync(dir).flatMap((f) => {
      const p = resolve(dir, f);
      return statSync(p).isDirectory() ? walk(p) : [p];
    });
  for (const file of walk(out).filter((f) => /\.(js|html|css|json)$/.test(f))) {
    const src = readFileSync(file, 'utf8');
    if (src.includes('assets/node_modules/')) writeFileSync(file, src.split('assets/node_modules/').join('assets/vendor/'));
  }
}
const leftover = (dir) =>
  readdirSync(dir).some((f) => f === 'node_modules' || (statSync(resolve(dir, f)).isDirectory() && leftover(resolve(dir, f))));
if (leftover(out)) throw new Error('a node_modules folder is still in the build');

// Single-page app: every route (/pet/…, /auth/callback?code=…) must load index.html. Cloudflare serves 404.html
// for unknown paths (Workers "404-page", or Pages); it is the app itself, which then opens the right screen.
if (withSite) {
  // One domain for both: the site keeps /, /<lang>/, its pages and files; the app's page is app.html.
  renameSync(resolve(out, 'index.html'), resolve(out, 'app.html'));
  // What the entry screen needs first, warmed by the site in the background (landing.js): the app's scripts, the entry
  // screen's code, its logo and its photo, so « Me connecter » opens with no empty page (founder's report, 31/12/2026).
  const appHtml = readFileSync(resolve(out, 'app.html'), 'utf8');
  const scripts = [...appHtml.matchAll(/<script[^>]*src="(\/_expo\/[^"]+\.js)"/g)].map((m) => m[1]);
  const js = resolve(out, '_expo/static/js/web');
  const welcome = readdirSync(js).filter((f) => /^welcome-[0-9a-f]+\.js$/.test(f)).map((f) => `/_expo/static/js/web/${f}`);
  const photoDir = resolve(out, 'assets/assets/images/welcome');
  const photo = existsSync(photoDir) ? readdirSync(photoDir).filter((f) => /^street\.[0-9a-f]+\.jpg$/.test(f)).map((f) => `/assets/assets/images/welcome/${f}`) : [];
  // The logo that glides from the site's corner (day and night), so it is drawn from the first frame.
  const images = resolve(out, 'assets/assets/images');
  const logos = readdirSync(images).filter((f) => /^logo-welcome(-night)?\.[0-9a-f]+\.png$/.test(f)).map((f) => `/assets/assets/images/${f}`);
  if (!scripts.length || welcome.length !== 1 || photo.length !== 1 || logos.length !== 2) throw new Error('app-warm.json: entry files not found');
  writeFileSync(resolve(out, 'app-warm.json'), JSON.stringify([...scripts, ...welcome, ...logos, ...photo]));
  execFileSync('node', ['scripts/build-site.mjs'], { cwd: root, stdio: 'inherit' });
  const site = resolve(root, 'site');
  const siteFiles = (dir) =>
    readdirSync(dir).flatMap((f) => {
      const p = resolve(dir, f);
      return statSync(p).isDirectory() ? siteFiles(p) : [p];
    });
  for (const file of siteFiles(site)) {
    const rel = file.slice(site.length + 1);
    if (existsSync(resolve(out, rel))) throw new Error(`site and app both have ${rel}`);
    mkdirSync(dirname(resolve(out, rel)), { recursive: true });
    copyFileSync(file, resolve(out, rel));
  }
} else copyFileSync(resolve(out, 'index.html'), resolve(out, '404.html'));
writeFileSync(
  resolve(out, '_headers'),
  [
    '/*',
    '  X-Content-Type-Options: nosniff',
    '  Referrer-Policy: strict-origin-when-cross-origin',
    '  X-Frame-Options: DENY',
    '  Permissions-Policy: geolocation=(self), camera=(self), microphone=()',
    '/_expo/static/*',
    '  Cache-Control: public, max-age=31536000, immutable',
    '',
  ].join('\n'),
);

writeFileSync(resolve(out, 'version.json'), JSON.stringify({ build: buildId }) + '\n');

// Never ship a secret: the same check as `npm run secrets`, on the built files.
execFileSync('node', ['scripts/check-secrets.mjs', out], { cwd: root, stdio: 'inherit' });

if (zipArg) {
  rmSync(resolve(zipArg), { force: true });
  execFileSync('zip', ['-qr', resolve(zipArg), '.'], { cwd: out });
  console.log(`zipped to ${zipArg}`);
}

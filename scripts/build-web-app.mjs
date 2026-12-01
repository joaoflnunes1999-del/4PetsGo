#!/usr/bin/env node
/**
 * Builds the web version of the app for https://app.4petsgo.com (real accounts: reads EXPO_PUBLIC_* from .env),
 * checks the bundle holds no secret key, and zips it for Cloudflare (Workers static assets, "New deployment").
 *   node scripts/build-web-app.mjs <out-dir> [zip-path]
 * Every path the app does not know as a file falls back to index.html (single-page app, Expo Router).
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const [outArg, zipArg] = process.argv.slice(2);
if (!outArg) throw new Error('usage: node scripts/build-web-app.mjs <out-dir> [zip-path]');
const out = resolve(outArg);

const env = existsSync(resolve(root, '.env')) ? readFileSync(resolve(root, '.env'), 'utf8') : '';
if (!/EXPO_PUBLIC_SUPABASE_URL=\S+/.test(env) || !/EXPO_PUBLIC_SUPABASE_ANON_KEY=\S+/.test(env)) {
  throw new Error('.env must hold EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY (public values) for real accounts');
}

rmSync(out, { recursive: true, force: true });
// No EXPO_PUBLIC_DEMO: the demo tools and demo Pet Sitters stay out of the real app.
const buildEnv = { ...process.env, EXPO_OFFLINE: '1' };
delete buildEnv.EXPO_PUBLIC_DEMO;
execFileSync('npx', ['expo', 'export', '-p', 'web', '--output-dir', out], { cwd: root, stdio: 'inherit', env: buildEnv });

// Single-page app: unknown paths (/pet/…, /auth/callback?code=…) are served by index.html.
writeFileSync(resolve(out, '_redirects'), '/* /index.html 200\n');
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

// Never ship a secret: the same check as `npm run secrets`, on the built files.
execFileSync('node', ['scripts/check-secrets.mjs', out], { cwd: root, stdio: 'inherit' });

if (zipArg) {
  rmSync(resolve(zipArg), { force: true });
  execFileSync('zip', ['-qr', resolve(zipArg), '.'], { cwd: out });
  console.log(`zipped to ${zipArg}`);
}

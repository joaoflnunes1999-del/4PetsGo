#!/usr/bin/env node
/**
 * Keys stay on the server (founder's rule): fails when a secret could end up in the app or in git.
 *   node scripts/check-secrets.mjs [built-web-dir …]
 * Scans every file tracked by git, the local .env files and, when given, built bundles. Only these public
 * values may reach the app: EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY (publishable / anon key),
 * EXPO_PUBLIC_DEMO, EXPO_PUBLIC_GOOGLE_MAPS_KEY (browser key restricted to the app's domains) and
 * EXPO_PUBLIC_TURNSTILE_SITE_KEY (Cloudflare Turnstile site key: public by design; its secret lives in Supabase Auth),
 * EXPO_PUBLIC_GOOGLE_CLIENT_ID (Google OAuth client ID: public by design, its secret lives in Supabase Auth). Secrets live in Edge Function secrets (`supabase secrets set`), never here.
 */
import { execSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ALLOWED_PUBLIC_ENV = new Set(['EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_ANON_KEY', 'EXPO_PUBLIC_DEMO', 'EXPO_PUBLIC_GOOGLE_MAPS_KEY', 'EXPO_PUBLIC_BUILD_ID', 'EXPO_PUBLIC_TURNSTILE_SITE_KEY', 'EXPO_PUBLIC_GOOGLE_CLIENT_ID']);

// The Google Maps browser key is public by design (it is sent to Google from every visitor's browser) and is
// protected by its HTTP-referrer restriction: only this exact value is accepted, never any other Google key.
const mapsKey = (() => {
  try {
    return (readFileSync('.env', 'utf8').match(/^EXPO_PUBLIC_GOOGLE_MAPS_KEY=(\S+)/m) ?? [])[1];
  } catch {
    return undefined;
  }
})();

const PATTERNS = [
  ['Supabase secret key', /\bsb_secret_[A-Za-z0-9_-]{10,}/],
  ['Supabase personal access token', /\bsbp_[a-f0-9]{40}\b/],
  ['Stripe secret / restricted key', /\b(sk|rk)_(live|test)_[A-Za-z0-9]{10,}/],
  ['Stripe webhook secret', /\bwhsec_[A-Za-z0-9]{20,}/],
  ['Resend API key', /\bre_[A-Za-z0-9]{8,}_[A-Za-z0-9]{16,}/],
  ['OpenAI / Anthropic key', /\bsk-(ant-|proj-)?[A-Za-z0-9_-]{24,}/],
  ['AWS access key', /\bAKIA[0-9A-Z]{16}\b/],
  ['Google API key', /\bAIza[0-9A-Za-z_-]{35}\b/],
  ['Slack token', /\bxox[abpr]-[A-Za-z0-9-]{10,}/],
  ['GitHub token', /\bgh[pousr]_[A-Za-z0-9]{36,}\b/],
  ['Private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
];
const JWT = /\beyJ[A-Za-z0-9_-]{10,}\.(eyJ[A-Za-z0-9_-]{10,})\.[A-Za-z0-9_-]{10,}/g;

/** A JWT is only acceptable when it is a Supabase anon key; service_role (or any other role) is a secret. */
function jwtProblem(text) {
  for (const m of text.matchAll(JWT)) {
    try {
      const payload = JSON.parse(Buffer.from(m[1], 'base64url').toString('utf8'));
      if (payload.role && payload.role !== 'anon') return `JWT with role "${payload.role}"`;
    } catch {
      /* not a JWT */
    }
  }
  return undefined;
}

const SKIP = /(^|\/)(node_modules|\.git|\.expo|ios|android)\/|\.(png|jpe?g|webp|gif|ico|ttf|otf|woff2?|mp4|zip|pdf)$/i;
const problems = [];

function scan(file, text) {
  const checked = mapsKey ? text.split(mapsKey).join('') : text;
  for (const [name, re] of PATTERNS) if (re.test(checked)) problems.push(`${file}: ${name}`);
  const jwt = jwtProblem(text);
  if (jwt) problems.push(`${file}: ${jwt}`);
  // App code may only read the public variables.
  if (/^(src|app\.json|app\.config)/.test(file)) {
    for (const m of text.matchAll(/process\.env\.([A-Z0-9_]+)/g)) {
      if (!ALLOWED_PUBLIC_ENV.has(m[1]) && m[1] !== 'NODE_ENV') problems.push(`${file}: reads process.env.${m[1]} (only public EXPO_PUBLIC_* values allowed in the app)`);
    }
  }
}

const tracked = execSync('git ls-files -z', { encoding: 'utf8' }).split('\0').filter(Boolean);
for (const file of tracked) {
  if (SKIP.test(file) || !existsSync(file) || statSync(file).size > 2_000_000) continue;
  scan(file, readFileSync(file, 'utf8'));
}

// Local env files: only the allowed public names, and no secret values.
for (const file of readdirSync('.').filter((f) => f.startsWith('.env'))) {
  const text = readFileSync(file, 'utf8');
  scan(file, text);
  for (const line of text.split('\n')) {
    const name = line.match(/^\s*([A-Z0-9_]+)\s*=/)?.[1];
    if (name && name.startsWith('EXPO_PUBLIC_') && !ALLOWED_PUBLIC_ENV.has(name)) problems.push(`${file}: ${name} would be bundled into the app`);
    if (name && !name.startsWith('EXPO_PUBLIC_')) problems.push(`${file}: ${name} — secrets belong in Edge Function secrets, not in the app's .env`);
  }
}

// Built bundles (e.g. the web preview), when given.
function walk(dir) {
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(js|html|json|map)$/.test(p)) scan(p, readFileSync(p, 'utf8'));
  }
}
for (const dir of process.argv.slice(2)) walk(dir);

if (problems.length) {
  console.error('Secrets check FAILED:\n' + problems.map((p) => `  - ${p}`).join('\n'));
  process.exit(1);
}
console.log(`Secrets check passed (${tracked.length} tracked files${process.argv.length > 2 ? ' + bundles' : ''}): only public keys in the app.`);

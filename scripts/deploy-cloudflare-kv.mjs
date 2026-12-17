#!/usr/bin/env node
/**
 * Publishes a folder of static files (the web app build, or site/) to an existing Cloudflare Worker, using only
 * the account API token (no assets upload session). Files go to a Workers KV namespace under a new version
 * prefix, then a tiny Worker serves them: content type, security headers, long cache for hashed files, and
 * (with --spa) every unknown path answered by index.html (Expo Router app). The Worker keeps its custom domains.
 * --canonical=<host> --redirect-from=<host,host>: pages on those hosts are sent to the main host (301).
 * --geo=site|app: language of a first visit from the visitor's place and browser (src/features/locale/geoLanguage.ts):
 *   site: "/" (French) sends to /<lang>/ unless the visitor already chose (cookie `lang`) or is a search robot;
 *   app: every page carries the cookie `geo_lang`, read by the app until the member picks a language.
 *
 *   CLOUDFLARE_ACCOUNT_ID=… node scripts/deploy-cloudflare-kv.mjs <folder> <worker-name> [--spa]
 *
 * The API token is not read here: in Claude Code cloud sessions the network proxy adds it to api.cloudflare.com
 * requests. Elsewhere, set CLOUDFLARE_API_TOKEN and it is sent as a Bearer token.
 */
import { createHash } from 'node:crypto';
import ts from 'typescript';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const [dirArg, worker, ...flags] = process.argv.slice(2);
const account = process.env.CLOUDFLARE_ACCOUNT_ID;
if (!dirArg || !worker || !account) throw new Error('usage: CLOUDFLARE_ACCOUNT_ID=… node scripts/deploy-cloudflare-kv.mjs <folder> <worker> [--spa]');
const spa = flags.includes('--spa');
// --canonical=4petsgo.app --redirect-from=app.4petsgo.com,www.4petsgo.app : pages opened on an old or secondary
// address go to the main one (301, same path and query). Never files (an open page still loads its own) nor
// /auth/… (a sign-in finishes where it started: its one-time code is tied to that address).
const flag = (name) => flags.find((f) => f.startsWith(`--${name}=`))?.split('=')[1] ?? '';
const canonical = flag('canonical');
const redirectFrom = flag('redirect-from');
const geo = flag('geo');
if (geo && !geo.split(',').every((g) => ['site', 'app'].includes(g))) throw new Error('--geo must be site, app or site,app');
// --spa-index=/app.html : the page served for every app route when the site holds index.html (one domain, 06/12/2026).
const spaIndex = flag('spa-index') || '/index.html';
// The tested rule, compiled for the Worker (founder's request, 04/12/2026).
const compile = (file) =>
  ts
    .transpileModule(readFileSync(resolve(import.meta.dirname, '..', file), 'utf8'), {
      compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext },
    })
    .outputText.replace(/^export /gm, '');
const geoSource = compile('src/features/locale/geoLanguage.ts');
// Address directories through our domain (09/12/2026): the tested allowlist of src/features/location/geoProxy.ts.
const geoProxySource = compile('src/features/location/geoProxy.ts');
const dir = resolve(dirArg);
const API = `https://api.cloudflare.com/client/v4/accounts/${account}`;
const auth = process.env.CLOUDFLARE_API_TOKEN && process.env.CLOUDFLARE_API_TOKEN !== 'proxy-injected' ? { Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}` } : {};

async function api(path, init = {}) {
  const res = await fetch(`${API}${path}`, { ...init, headers: { ...auth, ...(init.headers ?? {}) } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.success === false) throw new Error(`${init.method ?? 'GET'} ${path}: ${res.status} ${JSON.stringify(body.errors ?? body)}`);
  return body.result;
}

// 1. The namespace that holds this Worker's files.
const title = `${worker}-files`;
const spaces = await api('/storage/kv/namespaces?per_page=100');
const ns = spaces.find((n) => n.title === title) ?? (await api('/storage/kv/namespaces', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title }) }));

// 2. Every file under a version prefix named after the content (old and new files never mix while publishing;
// publishing the same build again reuses the same keys).
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const files = walk(dir).filter((f) => !/(^|\/)(\.|_headers$|_redirects$|wrangler\.jsonc?$)/.test(relative(dir, f)));
const digest = createHash('sha256');
files.sort().forEach((f) => digest.update(relative(dir, f)).update(readFileSync(f)));
const version = `v${digest.digest('hex').slice(0, 12)}`;
let batch = [];
let size = 0;
const flush = async () => {
  if (!batch.length) return;
  await api(`/storage/kv/namespaces/${ns.id}/bulk`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(batch) });
  batch = [];
  size = 0;
};
for (const f of files) {
  const value = readFileSync(f).toString('base64');
  if (size + value.length > 40_000_000 || batch.length >= 500) await flush();
  batch.push({ key: `${version}/${relative(dir, f).split('\\').join('/')}`, value, base64: true });
  size += value.length;
}
await flush();
console.log(`${files.length} files uploaded to KV ${title} (${version})`);

// The version served until now: its files stay one more publication (pages already open still load them).
const previous = await api(`/workers/scripts/${worker}/settings`)
  .then((s) => (s.bindings ?? []).find((b) => b.name === 'VERSION')?.text)
  .catch(() => undefined);

// 3. The Worker that serves them.
const code = `
${geoSource}
${geoProxySource}
// /api/geo?u=<directory address>: the app's address searches, asked by the Worker (any network, any IP of the member),
// answers cached at the edge for a day and shared by every member. Only the allowed directory services.
async function geoProxy(request, ctx) {
  const upstream = geoUpstream(request.url);
  const cors = { 'access-control-allow-origin': '*', 'x-content-type-options': 'nosniff' };
  if (!upstream) return new Response('{"error":"not_allowed"}', { status: 400, headers: { ...cors, 'content-type': 'application/json', 'cache-control': 'no-store' } });
  const key = new Request('https://geo.cache/' + encodeURIComponent(upstream), { method: 'GET' });
  const hit = await caches.default.match(key);
  if (hit) return hit;
  try {
    const res = await fetch(upstream, { headers: { accept: 'application/json', 'user-agent': '4PetsGo/1.0 (+https://4petsgo.com)' }, signal: AbortSignal.timeout(GEO_UPSTREAM_TIMEOUT_MS) });
    const body = await res.arrayBuffer();
    const headers = { ...cors, 'content-type': 'application/json; charset=utf-8', 'cache-control': res.ok ? 'public, max-age=' + GEO_CACHE_SECONDS : 'no-store' };
    const out = new Response(request.method === 'HEAD' ? null : body, { status: res.ok ? 200 : 502, headers });
    if (res.ok) ctx.waitUntil(caches.default.put(key, new Response(body, { status: 200, headers })));
    else console.log(JSON.stringify({ geo: upstream.split('?')[0], status: res.status }));
    return out;
  } catch (e) {
    console.log(JSON.stringify({ geo: upstream.split('?')[0], error: String(e) }));
    return new Response('{"error":"unavailable"}', { status: 502, headers: { ...cors, 'content-type': 'application/json', 'cache-control': 'no-store' } });
  }
}
const BOT = /bot|crawl|spider|slurp|lighthouse|facebookexternalhit|preview/i;
const cookieOf = (request, name) => (request.headers.get('cookie') || '').split(';').map((c) => c.trim()).find((c) => c.startsWith(name + '='))?.slice(name.length + 1);
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml', ico: 'image/x-icon', ttf: 'font/ttf', otf: 'font/otf', woff: 'font/woff', woff2: 'font/woff2', txt: 'text/plain; charset=utf-8', md: 'text/plain; charset=utf-8', xml: 'application/xml', webmanifest: 'application/manifest+json', pdf: 'application/pdf' };
const SECURITY = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', 'x-frame-options': 'DENY', 'permissions-policy': 'geolocation=(self), camera=(self), microphone=()' };
export default {
  async fetch(request, env, ctx) {
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', { status: 405 });
    if (new URL(request.url).pathname === GEO_PROXY_PATH) return geoProxy(request, ctx);
    // Cost audit: files come from Cloudflare's edge cache when they can, not from KV on every request.
    // The cache key carries the published version: a new publication never serves a file cached before it.
    const edge = caches.default;
    const edgeKey = new Request(request.url + (request.url.includes('?') ? '&' : '?') + '__v=' + env.VERSION, { method: 'GET' });
    if (request.method === 'GET') { const hit = await edge.match(edgeKey); if (hit) return hit; }
    const url = new URL(request.url);
    const lastSegment = url.pathname.split('/').pop();
    if (env.CANONICAL && env.REDIRECT_FROM.split(',').includes(url.hostname) && !url.pathname.startsWith('/auth/') && !lastSegment.includes('.')) {
      return new Response(null, { status: 301, headers: { location: 'https://' + env.CANONICAL + url.pathname + url.search, 'cache-control': 'no-store' } });
    }
    // First visit of the site's French home: the visitor's language (place + browser), unless already chosen.
    const cf = request.cf || {};
    const visitorLang = () => geoLanguage(cf.country, cf.regionCode, request.headers.get('accept-language'));
    if ((env.GEO || '').split(',').includes('site') && url.pathname === '/' && !url.searchParams.has('lang') && !cookieOf(request, 'lang') && !BOT.test(request.headers.get('user-agent') || '')) {
      const lang = visitorLang();
      if (lang !== 'fr') return new Response(null, { status: 302, headers: { location: '/' + lang + '/' + url.search, 'cache-control': 'no-store', vary: 'accept-language' } });
    }
    let path = decodeURIComponent(url.pathname);
    if (path.endsWith('/')) path += 'index.html';
    const read = (p) => env.FILES.get(env.VERSION + p, 'arrayBuffer');
    let body = await read(path);
    const last = path.split('/').pop();
    if (!body && !last.includes('.')) { body = await read(path + '.html'); if (body) path += '.html'; }
    if (!body && !last.includes('.')) { body = await read(path + '/index.html'); if (body) path += '/index.html'; }
    let status = 200;
    const isFile = path.startsWith('/_expo/') || path.startsWith('/assets/') || last.includes('.');
    if (!body && isFile) { console.log(JSON.stringify({ miss: path, version: env.VERSION })); return new Response('Not found', { status: 404, headers: { ...SECURITY, 'cache-control': 'no-store' } }); }
    if (!body && env.SPA === '1') { path = env.SPA_INDEX || '/index.html'; body = await read(path); }
    if (!body) { status = 404; path = '/404.html'; body = await read(path); if (!body) return new Response('Not found', { status: 404, headers: SECURITY }); }
    const ext = path.split('.').pop().toLowerCase();
    const hashed = path.startsWith('/_expo/static/') || /\\.[0-9a-f]{16,}\\.\\w+$/.test(path);
    const headers = { ...SECURITY, 'content-type': TYPES[ext] || 'application/octet-stream', 'cache-control': hashed ? 'public, max-age=31536000, immutable' : ext === 'html' || path === '/version.json' ? 'no-cache' : 'public, max-age=3600' };
    const response = new Response(request.method === 'HEAD' ? null : body, { status, headers });
    // The app reads these suggestions: the language until the member picks one (src/i18n/index.ts), the visitor's
    // country for the phone's dialling code (src/lib/geoCountry.ts).
    if ((env.GEO || '').split(',').includes('app') && ext === 'html') {
      response.headers.append('set-cookie', 'geo_lang=' + visitorLang() + '; Path=/; Max-Age=86400; SameSite=Lax; Secure');
      if (/^[A-Z]{2}$/.test(cf.country || '')) response.headers.append('set-cookie', 'geo_cc=' + cf.country + '; Path=/; Max-Age=86400; SameSite=Lax; Secure');
    }
    if (request.method === 'GET' && status === 200 && ext !== 'html' && path !== '/version.json') ctx.waitUntil(edge.put(edgeKey, response.clone()));
    return response;
  },
};
`;
const form = new FormData();
form.append(
  'metadata',
  new Blob(
    [
      JSON.stringify({
        main_module: 'worker.js',
        compatibility_date: '2026-11-01',
        // Workers Logs: every request and file miss can be read from the dashboard (or the API) to diagnose.
        observability: { enabled: true, head_sampling_rate: 1 },
        bindings: [
          { type: 'kv_namespace', name: 'FILES', namespace_id: ns.id },
          { type: 'plain_text', name: 'VERSION', text: version },
          { type: 'plain_text', name: 'SPA', text: spa ? '1' : '0' },
          { type: 'plain_text', name: 'SPA_INDEX', text: spaIndex },
          { type: 'plain_text', name: 'CANONICAL', text: canonical },
          { type: 'plain_text', name: 'REDIRECT_FROM', text: redirectFrom },
          { type: 'plain_text', name: 'GEO', text: geo },
        ],
      }),
    ],
    { type: 'application/json' },
  ),
);
form.append('worker.js', new Blob([code], { type: 'application/javascript+module' }), 'worker.js');
await api(`/workers/scripts/${worker}`, { method: 'PUT', body: form });
console.log(`Worker ${worker} now serves ${version}${spa ? ' (single-page app)' : ''}${canonical ? `, ${redirectFrom} → ${canonical}` : ''}`);

// 4. Files of versions older than the previous one are removed (a page opened just before publishing still finds
// the files it asks for).
const old = [];
let cursor;
do {
  const res = await fetch(`${API}/storage/kv/namespaces/${ns.id}/keys?limit=1000${cursor ? `&cursor=${cursor}` : ''}`, { headers: auth }).then((r) => r.json());
  (res.result ?? []).forEach((k) => !k.name.startsWith(`${version}/`) && !(previous && k.name.startsWith(`${previous}/`)) && old.push(k.name));
  cursor = res.result_info?.cursor;
} while (cursor);
for (let i = 0; i < old.length; i += 1000) {
  await api(`/storage/kv/namespaces/${ns.id}/bulk/delete`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(old.slice(i, i + 1000)) });
}
if (old.length) console.log(`${old.length} files of earlier versions removed`);

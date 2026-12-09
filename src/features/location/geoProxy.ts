/**
 * Address directories through our own domain (founder's report, 09/12/2026: on a friend's internet, no address was
 * suggested). The browser asked data.geopf.fr, api3.geo.admin.ch and photon.komoot.io itself: a network, a DNS
 * filter, a browser extension or a per-IP limit of those services could silence the suggestions. Now the app only
 * asks 4petsgo.com (`/api/geo?u=…`), and our Cloudflare Worker asks the directory (scripts/deploy-cloudflare-kv.mjs,
 * which compiles this file), with an edge cache shared by every member.
 * Only the directories' search and reverse services can be reached through it, never another address. Pure and tested.
 */

/** Host → the paths that may be asked (search as you type, postal codes, reverse geocoding). */
const ALLOWED: Record<string, string[]> = {
  'data.geopf.fr': ['/geocodage/search', '/geocodage/reverse'],
  'api3.geo.admin.ch': ['/rest/services/api/SearchServer', '/rest/services/api/MapServer/identify'],
  'photon.komoot.io': ['/api/', '/api', '/reverse'],
};

export const GEO_PROXY_PATH = '/api/geo';
/** Answers kept at the edge: an address does not move in a day. */
export const GEO_CACHE_SECONDS = 86400;
/** One directory that does not answer in time never holds the others back. */
export const GEO_UPSTREAM_TIMEOUT_MS = 6000;

/** The directory address of a proxied request, or undefined when it is not one we allow. */
export function geoUpstream(requestUrl: string): string | undefined {
  let target: URL;
  try {
    const u = new URL(requestUrl);
    if (u.pathname !== GEO_PROXY_PATH) return undefined;
    target = new URL(u.searchParams.get('u') ?? '');
  } catch {
    return undefined;
  }
  if (target.protocol !== 'https:' || target.port || target.username || target.password) return undefined;
  const paths = ALLOWED[target.hostname];
  if (!paths || !paths.includes(target.pathname)) return undefined;
  return target.toString();
}

/** The address the app asks for a directory URL: on our domain (`base` empty = the page's own origin). */
export function geoProxied(upstream: string, base: string): string {
  return `${base}${GEO_PROXY_PATH}?u=${encodeURIComponent(upstream)}`;
}

/** Our domains: a page served there asks its own origin; elsewhere (iPhone, dev, tests) 4petsgo.com. */
export function geoBase(pageHost: string | undefined): string {
  return pageHost && /(^|\.)4petsgo\.(com|app)$/.test(pageHost) ? '' : 'https://4petsgo.com';
}

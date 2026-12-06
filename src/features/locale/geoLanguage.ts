/**
 * Language of a first visit to 4petsgo.com (site and app) (founder's request, 04/12/2026: "Portugal → Portuguese,
 * Ticino → Italian, Vaud → French, as precise as possible"). Cloudflare gives each request the visitor's country
 * and region (ISO 3166-2 subdivision: Swiss canton, Belgian province, Canadian province); the browser gives the
 * languages its owner reads (Accept-Language).
 *  1. The place gives the local language (canton by canton in Switzerland, Flanders or Wallonia in Belgium,
 *     Quebec in Canada).
 *  2. When the browser does not read that language but reads one of ours, the browser wins: a Portuguese family
 *     in Geneva whose phone is in Portuguese gets Portuguese, a tourist with an English phone in Lugano English.
 *  3. Elsewhere in the world: the browser's first language we have, else English.
 * Pure: also compiled into the Cloudflare Workers by scripts/deploy-cloudflare-kv.mjs (keep it self-contained).
 */
export type SiteLanguage = 'fr' | 'en' | 'de' | 'it' | 'es' | 'nl' | 'pt';

export function geoLanguage(country?: string | null, region?: string | null, acceptLanguage?: string | null): SiteLanguage {
  const supported = ['fr', 'en', 'de', 'it', 'es', 'nl', 'pt'];
  const c = String(country || '').toUpperCase();
  const r = String(region || '').toUpperCase();
  const byCountry: Record<string, string> = {};
  const add = (lang: string, list: string) => list.split(' ').forEach((code) => (byCountry[code] = lang));
  add('fr', 'FR MC LU GP MQ GF RE YT PM NC PF WF BL MF SN CI CM ML BF NE TG BJ GA CG CD GN MG TN MA DZ HT');
  add('de', 'DE AT LI');
  add('it', 'IT SM VA');
  add('es', 'ES MX AR CO CL PE VE EC UY PY BO CR PA DO GT HN SV NI CU PR');
  add('pt', 'PT BR AO MZ CV GW ST TL');
  add('nl', 'NL SR');
  add('en', 'GB IE US AU NZ ZA IN SG MT');
  let local = byCountry[c] || '';
  if (c === 'CH') {
    if (r === 'TI') local = 'it';
    else if (['GE', 'VD', 'NE', 'JU', 'VS', 'FR'].includes(r)) local = 'fr';
    else local = 'de';
  } else if (c === 'BE') {
    local = r.startsWith('V') ? 'nl' : 'fr';
  } else if (c === 'CA') {
    local = r === 'QC' ? 'fr' : 'en';
  }
  // Browser languages, best first ("pt-PT,pt;q=0.9,en;q=0.5" → pt, en).
  const accepted = String(acceptLanguage || '')
    .split(',')
    .map((part, i) => {
      const [tag, ...params] = part.trim().split(';');
      const q = params.map((p) => p.trim()).find((p) => p.startsWith('q='));
      return { lang: tag.trim().slice(0, 2).toLowerCase(), q: q ? Number(q.slice(2)) || 0 : 1, i };
    })
    .filter((x) => /^[a-z]{2}$/.test(x.lang) && x.q > 0)
    .sort((a, b) => b.q - a.q || a.i - b.i)
    .map((x) => x.lang);
  const ours = accepted.filter((l) => supported.includes(l));
  if (!local) return (ours[0] || 'en') as SiteLanguage;
  if (accepted.length && !accepted.includes(local) && ours.length) return ours[0] as SiteLanguage;
  return local as SiteLanguage;
}

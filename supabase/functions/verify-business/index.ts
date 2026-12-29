// Statut du Pet Sitter and informations fiscales (founder's decisions of 29/12/2026). The badge « Professionnel
// vérifié » only with a business found active in an official register: SIRET (France), IDE (Switzerland,
// Liechtenstein), VAT number in VIES (other EU countries), bearing the Pet Sitter's family name when the register gives
// a name (a country that gives none: the active number is enough, ⚠️ à valider).
// Body: { action: 'lookup', country, number } → { found, active, name, city } (sign-up, no account yet: limited per IP)
//       { action: 'verify', country, number } → { verified, failure, name, city } (the signed-in Pet Sitter; the
//       result is recorded by public.business_check_record, the only writer of the badge).
//       { action: 'tax', tin } → { valid } (DAC7: the tax number of a Pet Sitter living in the EU, checked with TIN on
//       Europa, recorded by public.tax_record).
import { createClient } from 'npm:@supabase/supabase-js@2.49.4';
import {
  CH_UID, type Country, EU_COUNTRIES, FR_SEARCH, type Found, TIN_CHECK, VIES, belongsTo, businessKind, euCode, normalizeNumber,
  parseCh, parseFr, parseTin, parseVies, tinRequest, uidRequest, validNumber,
} from '../_shared/business.ts';
import { CORS, guard, json, readJson, secret } from '../_shared/guard.ts';

type Body = { action?: string; country?: string; number?: string; tin?: string };

async function lookup(country: Country, number: string): Promise<Found | null> {
  const signal = AbortSignal.timeout(8000);
  if (businessKind(country) === 'vat') {
    const res = await fetch(VIES, {
      method: 'POST',
      signal,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ countryCode: euCode(country), vatNumber: number }),
    });
    if (!res.ok) throw new Error(`VIES ${res.status}`);
    return parseVies(await res.json());
  }
  if (country === 'FR') {
    const res = await fetch(`${FR_SEARCH}?q=${number}&page=1&per_page=5`, { signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`registry ${res.status}`);
    return parseFr(await res.json(), number);
  }
  const res = await fetch(CH_UID, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'text/xml; charset=utf-8', SOAPAction: '"http://www.uid.admin.ch/xmlns/uid-wse/IPublicServices/GetByUID"' },
    body: uidRequest(number),
  });
  const xml = await res.text();
  // An unknown or cancelled number is a SOAP fault (HTTP 500) that names it; anything else is the register being down.
  if (!res.ok && !/Data_validation_failed|NotFound|not found/i.test(xml)) throw new Error(`registry ${res.status}`);
  return parseCh(xml);
}

/** DAC7: the tax number of a Pet Sitter living in the EU, checked by the European Commission, then recorded. */
async function tax(req: Request, body: Body): Promise<Response> {
  const g = await guard(req, 'registry');
  if (g instanceof Response) return g;
  const { user, admin } = g;
  const { data: profile } = await admin.from('profiles').select('role, country').eq('id', user.id).maybeSingle();
  if (!profile || profile.role !== 'sitter') return json(403, { code: 'SITTERS_ONLY' });
  const country = String(profile.country ?? '');
  if (!EU_COUNTRIES.includes(country)) return json(409, { code: 'TAX_NOT_REQUIRED' });
  const tin = String(body.tin ?? '').toUpperCase().replace(/[^0-9A-Z]/g, '');
  if (tin.length < 5 || tin.length > 20) return json(200, { valid: false });
  let valid: boolean | null;
  try {
    const res = await fetch(TIN_CHECK, {
      method: 'POST',
      signal: AbortSignal.timeout(8000),
      headers: { 'Content-Type': 'text/xml; charset=utf-8', SOAPAction: '""' },
      body: tinRequest(country, tin),
    });
    valid = parseTin(await res.text());
  } catch (e) {
    console.error('verify-business tax', e);
    valid = null;
  }
  if (valid === null) return json(503, { code: 'REGISTRY_UNAVAILABLE' });
  if (!valid) return json(200, { valid: false });
  const { error } = await admin.rpc('tax_record', { p_profile: user.id, p_country: country, p_tin: tin });
  if (error) {
    console.error('verify-business tax record', error);
    return json(500, { code: 'RECORD_FAILED' });
  }
  return json(200, { valid: true });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json(405, { code: 'METHOD_NOT_ALLOWED' });
  const body = await readJson<Body>(req.clone(), 1024);
  if (body instanceof Response) return body;
  if (body.action === 'tax') return tax(req, body);
  const country = body.country === 'LI' ? 'CH' : String(body.country ?? '');
  const number = normalizeNumber(country, String(body.number ?? ''));
  if (!validNumber(country, number)) return json(400, { code: 'INVALID_NUMBER' });

  if (body.action === 'lookup') {
    const admin = createClient(secret('SUPABASE_URL'), secret('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
    const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim();
    const { error } = await admin.rpc('registry_lookup_allowed', { p_ip: ip });
    if (error) return json(error.message.includes('RATE_LIMITED') ? 429 : 503, { code: error.message.includes('RATE_LIMITED') ? 'RATE_LIMITED' : 'REGISTRY_UNAVAILABLE' });
    try {
      const found = await lookup(country, number);
      return json(200, found ? { found: true, active: found.active, name: found.name, city: found.city } : { found: false });
    } catch (e) {
      console.error('verify-business lookup', e);
      return json(503, { code: 'REGISTRY_UNAVAILABLE' });
    }
  }

  if (body.action !== 'verify') return json(400, { code: 'INVALID_ACTION' });
  const g = await guard(req, 'registry');
  if (g instanceof Response) return g;
  const { user, admin } = g;
  const { data: details } = await admin.from('personal_details').select('last_name').eq('id', user.id).maybeSingle();
  const { data: sitter } = await admin.from('sitter_profiles').select('id').eq('id', user.id).maybeSingle();
  if (!sitter) return json(404, { code: 'SITTER_NOT_FOUND' });

  let found: Found | null;
  try {
    found = await lookup(country, number);
  } catch (e) {
    console.error('verify-business verify', e);
    return json(503, { code: 'REGISTRY_UNAVAILABLE' });
  }
  // No name in the register (some VIES countries): the active number alone (⚠️ à valider).
  const failure = !found
    ? 'NOT_FOUND'
    : !found.active
      ? 'INACTIVE'
      : found.name && !belongsTo(found, details?.last_name ?? '')
        ? 'NAME_MISMATCH'
        : null;
  const { data, error } = await admin.rpc('business_check_record', {
    p_profile: user.id, p_country: country, p_number: number, p_name: found?.name ?? '', p_city: found?.city ?? '', p_failure: failure,
  });
  if (error) {
    console.error('verify-business record', error);
    return json(500, { code: 'RECORD_FAILED' });
  }
  const result = data as { verified: boolean; failure: string | null };
  return json(200, { verified: result.verified, failure: result.failure, name: found?.name ?? '', city: found?.city ?? '' });
});

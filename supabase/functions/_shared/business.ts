// Statut du Pet Sitter (29/12/2026): the official registers behind the badge « Professionnel vérifié », all free and
// without a key. France: INSEE / RNE through recherche-entreprises.api.gouv.fr. Switzerland and Liechtenstein: the UID
// register (www.uid-wse.admin.ch, SOAP). Other EU countries: the VAT number in VIES (European Commission); without one,
// no professional status (founder's decision). Tax numbers (DAC7): TIN on Europa (European Commission, SOAP).
// Pure parsing and matching here, tested; the calls in verify-business.

export type Country = string;
export type Found = { name: string; city: string; active: boolean; people: string[] };

export const FR_SEARCH = 'https://recherche-entreprises.api.gouv.fr/search';
export const CH_UID = 'https://www.uid-wse.admin.ch/V5.0/PublicServices.svc';
export const VIES = 'https://ec.europa.eu/taxation_customs/vies/rest-api/check-vat-number';
export const TIN_CHECK = 'https://ec.europa.eu/taxation_customs/tin/services/checkTinService';

/** Same patterns as the app (features/business/business.ts). */
const VAT_FORMATS: Record<string, RegExp> = {
  AT: /^U\d{8}$/, BE: /^[01]\d{9}$/, BG: /^\d{9,10}$/, CY: /^\d{8}[A-Z]$/, CZ: /^\d{8,10}$/, DE: /^\d{9}$/,
  DK: /^\d{8}$/, EE: /^\d{9}$/, ES: /^[0-9A-Z]\d{7}[0-9A-Z]$/, FI: /^\d{8}$/, GR: /^\d{9}$/, HR: /^\d{11}$/,
  HU: /^\d{8}$/, IE: /^(\d{7}[A-W][A-I]?|\d[A-Z+*]\d{5}[A-W])$/, IT: /^\d{11}$/, LT: /^(\d{9}|\d{12})$/,
  LU: /^\d{8}$/, LV: /^\d{11}$/, MT: /^\d{8}$/, NL: /^\d{9}B\d{2}$/, PL: /^\d{10}$/, PT: /^\d{9}$/,
  RO: /^\d{2,10}$/, SE: /^\d{12}$/, SI: /^\d{8}$/, SK: /^\d{10}$/,
};

export const EU_COUNTRIES = [...Object.keys(VAT_FORMATS), 'FR'];

/** How a business of this country is checked, or null (no professional status there). */
export function businessKind(country: string): 'siret' | 'ide' | 'vat' | null {
  if (country === 'FR') return 'siret';
  if (country === 'CH') return 'ide';
  return VAT_FORMATS[country] ? 'vat' : null;
}

/** The European Commission writes Greece « EL ». */
export const euCode = (country: string) => (country === 'GR' ? 'EL' : country);

/** The number as stored: digits (FR, CH), the VAT number without its prefix (upper case). */
export function normalizeNumber(country: string, raw: string): string {
  if (businessKind(country) !== 'vat') return raw.replace(/\D/g, '');
  const s = raw.toUpperCase().replace(/[^0-9A-Z+*]/g, '');
  const p = euCode(country);
  return s.startsWith(p) ? s.slice(p.length) : s;
}

/** Same rules as the app: SIRET Luhn (La Poste apart), IDE modulo 11, VAT format. */
export function validNumber(country: Country, n: string): boolean {
  const kind = businessKind(country);
  if (!kind) return false;
  if (kind === 'vat') return VAT_FORMATS[country].test(n);
  if (country === 'FR') {
    if (!/^\d{14}$/.test(n)) return false;
    if (n.startsWith('356000000')) return [...n].reduce((s, c) => s + Number(c), 0) % 5 === 0;
    let sum = 0;
    for (let i = 0; i < 14; i++) {
      let d = Number(n[13 - i]);
      if (i % 2 === 1) d = d * 2 > 9 ? d * 2 - 9 : d * 2;
      sum += d;
    }
    return sum % 10 === 0;
  }
  if (!/^\d{9}$/.test(n)) return false;
  const w = [5, 4, 3, 2, 7, 6, 5, 4];
  const check = 11 - (w.reduce((s, x, i) => s + x * Number(n[i]), 0) % 11);
  return check !== 10 && (check === 11 ? 0 : check) === Number(n[8]);
}

type FrResult = {
  nom_complet?: string;
  dirigeants?: { nom?: string; prenoms?: string; type_dirigeant?: string }[];
  matching_etablissements?: { siret?: string; etat_administratif?: string; libelle_commune?: string }[];
};

/** The establishment with this SIRET in a search answer, or null. Closed (« F ») is found but not active. */
export function parseFr(body: unknown, siret: string): Found | null {
  const results = (body as { results?: FrResult[] })?.results ?? [];
  for (const r of results) {
    const e = (r.matching_etablissements ?? []).find((x) => x.siret === siret);
    if (!e) continue;
    const people = (r.dirigeants ?? []).filter((d) => d.type_dirigeant === 'personne physique' && d.nom).map((d) => d.nom as string);
    return { name: r.nom_complet ?? '', city: e.libelle_commune ?? '', active: e.etat_administratif === 'A', people };
  }
  return null;
}

export function uidRequest(uid: string): string {
  return `<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:uid="http://www.uid.admin.ch/xmlns/uid-wse" xmlns:ns="http://www.ech.ch/xmlns/eCH-0097/5"><soapenv:Header/><soapenv:Body><uid:GetByUID><uid:uid><ns:uidOrganisationIdCategorie>CHE</ns:uidOrganisationIdCategorie><ns:uidOrganisationId>${uid}</ns:uidOrganisationId></uid:uid></uid:GetByUID></soapenv:Body></soapenv:Envelope>`;
}

const tag = (xml: string, name: string) => xml.match(new RegExp(`<(?:\\w+:)?${name}\\b[^>]*>([^<]*)<`))?.[1];
const unxml = (s: string) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

/**
 * The organisation of a GetByUID answer, or null (unknown number: empty answer or fault). Active: UID status
 * 1 to 4 (in mutation, provisional, definitive, being reactivated); 5 and more = deleted or cancelled. ⚠️ à valider.
 */
export function parseCh(xml: string): Found | null {
  const name = tag(xml, 'organisationName');
  if (!name) return null;
  const status = Number(tag(xml, 'uidregStatusEnterpriseDetail') ?? '0');
  return { name: unxml(name), city: unxml(tag(xml, 'town') ?? ''), active: status >= 1 && status <= 4, people: [] };
}

const fold = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z]+/g, ' ').trim();

/**
 * Is the business the Pet Sitter's own? Their family name must appear, as a whole word, in the business name (an
 * entreprise individuelle bears its owner's name; in Switzerland the law requires it, art. 945 CO) or in a director's
 * name (France). A company without the name is not verified: ⚠️ à valider by the founder (manual review then).
 */
export function belongsTo(found: Found, lastName: string): boolean {
  const words = fold(lastName).split(' ').filter((w) => w.length >= 2);
  if (!words.length) return false;
  const haystacks = [found.name, ...found.people].map((h) => ` ${fold(h)} `);
  return haystacks.some((h) => words.every((w) => h.includes(` ${w} `)));
}

type ViesAnswer = { valid?: boolean; isValid?: boolean; name?: string; address?: string; errorWrappers?: { error?: string }[] };

/** A VIES answer: valid number found (name and town when the country gives them, « --- » otherwise), or null. */
export function parseVies(body: unknown): Found | null {
  const a = body as ViesAnswer;
  if (a?.errorWrappers?.length) throw new Error(`VIES ${a.errorWrappers[0].error ?? 'error'}`);
  if (!(a?.valid ?? a?.isValid)) return null;
  const known = (s?: string) => (s && s.trim() !== '---' ? s.trim() : '');
  const lines = known(a.address).split('\n').map((l) => l.trim()).filter(Boolean);
  const town = (lines[lines.length - 1] ?? '').replace(/^[0-9A-Z-]*\d[0-9A-Z-]*\s+/, '');
  return { name: known(a.name), city: town, active: true, people: [] };
}

export function tinRequest(country: string, tin: string): string {
  return `<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:urn="urn:ec.europa.eu:taxud:tin:services:checkTin:types"><soapenv:Body><urn:checkTin><urn:countryCode>${euCode(country)}</urn:countryCode><urn:tinNumber>${tin}</urn:tinNumber></urn:checkTin></soapenv:Body></soapenv:Envelope>`;
}

/**
 * TIN on Europa's answer: valid when the structure is right and the check digit is not refused (a country without a
 * check digit gives no syntax answer). null: no answer to read (the service is down).
 */
export function parseTin(xml: string): boolean | null {
  const structure = tag(xml, 'validStructure');
  if (structure === undefined) return null;
  return structure === 'true' && tag(xml, 'validSyntax') !== 'false';
}

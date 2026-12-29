// Statut du Pet Sitter (29/12/2026): the official registers behind the badge « Professionnel vérifié ».
// France: INSEE / RNE through recherche-entreprises.api.gouv.fr (free, no key). Switzerland: the UID register
// (www.uid-wse.admin.ch, public SOAP service, no key). Pure parsing and matching here, tested; the calls in verify-business.

export type Country = 'FR' | 'CH';
export type Found = { name: string; city: string; active: boolean; people: string[] };

export const FR_SEARCH = 'https://recherche-entreprises.api.gouv.fr/search';
export const CH_UID = 'https://www.uid-wse.admin.ch/V5.0/PublicServices.svc';

/** Same rules as the app (features/business/business.ts): SIRET Luhn (La Poste apart), IDE modulo 11. */
export function validNumber(country: Country, n: string): boolean {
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

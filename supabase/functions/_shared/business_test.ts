import { assertEquals } from 'jsr:@std/assert@1';
import { belongsTo, businessKind, normalizeNumber, parseCh, parseFr, parseTin, parseVies, validNumber } from './business.ts';

Deno.test('numbers', () => {
  assertEquals(validNumber('FR', '98277091900016'), true);
  assertEquals(validNumber('FR', '98277091900017'), false);
  assertEquals(validNumber('CH', '116281710'), true);
  assertEquals(validNumber('CH', '105805080'), false);
});

Deno.test('France: the establishment of the SIRET, its directors', () => {
  const body = {
    results: [{
      nom_complet: 'RENAULT',
      dirigeants: [{ nom: 'RENAULT (LECOSSOIS)', prenoms: 'FANNY', type_dirigeant: 'personne physique' }, { nom: 'X SAS', type_dirigeant: 'personne morale' }],
      matching_etablissements: [{ siret: '98277091900016', etat_administratif: 'A', libelle_commune: 'VITTEFLEUR' }],
    }],
  };
  const found = parseFr(body, '98277091900016')!;
  assertEquals(found, { name: 'RENAULT', city: 'VITTEFLEUR', active: true, people: ['RENAULT (LECOSSOIS)'] });
  assertEquals(parseFr(body, '98277091900024'), null);
  assertEquals(parseFr({ results: [] }, '98277091900016'), null);
  assertEquals(belongsTo(found, 'Lecossois'), true);
  assertEquals(belongsTo(found, 'Renaud'), false);
  const closed = { results: [{ nom_complet: 'A', matching_etablissements: [{ siret: '1', etat_administratif: 'F' }] }] };
  assertEquals(parseFr(closed, '1')?.active, false);
});

Deno.test('Switzerland: the organisation and its status', () => {
  const xml = '<a:organisationName>Garde Dupont, Marie Dupont &amp; Cie</a:organisationName><town>Vevey</town><uidregStatusEnterpriseDetail>3</uidregStatusEnterpriseDetail>';
  const found = parseCh(xml)!;
  assertEquals(found.name, 'Garde Dupont, Marie Dupont & Cie');
  assertEquals(found.active, true);
  assertEquals(belongsTo(found, 'Dupont'), true);
  assertEquals(belongsTo(found, 'Dupon'), false);
  assertEquals(belongsTo(found, 'Müller'), false);
  assertEquals(parseCh(xml.replace('>3<', '>6<'))?.active, false);
  assertEquals(parseCh('<s:Fault>Invalid UID</s:Fault>'), null);
});

Deno.test('names: accents and case ignored, whole words only', () => {
  assertEquals(belongsTo({ name: 'GARDE ÉLODIE LEFÈVRE', city: '', active: true, people: [] }, 'Lefevre'), true);
  assertEquals(belongsTo({ name: 'LEFEVRES', city: '', active: true, people: [] }, 'Lefevre'), false);
  assertEquals(belongsTo({ name: 'X', city: '', active: true, people: [] }, ''), false);
});

Deno.test('VAT numbers of the other EU countries', () => {
  assertEquals(businessKind('PT'), 'vat');
  assertEquals(businessKind('GB'), null);
  assertEquals(normalizeNumber('GR', 'el 123456789'), '123456789');
  assertEquals(validNumber('DE', '811569869'), true);
  assertEquals(validNumber('DE', '81156986'), false);
  assertEquals(validNumber('NO', '123456789'), false);
});

Deno.test('VIES answers (real shapes of 29/12/2026)', () => {
  const pt = parseVies({ isValid: true, name: 'EDP, S.A.', address: 'AV 24 DE JULHO N 12\nLISBOA\n1249-300 LISBOA' });
  assertEquals(pt, { name: 'EDP, S.A.', city: 'LISBOA', active: true, people: [] });
  assertEquals(parseVies({ valid: true, name: '---', address: '---' }), { name: '', city: '', active: true, people: [] });
  assertEquals(parseVies({ valid: false }), null);
  let threw = false;
  try {
    parseVies({ actionSucceed: false, errorWrappers: [{ error: 'MS_UNAVAILABLE' }] });
  } catch {
    threw = true;
  }
  assertEquals(threw, true);
  // A country that gives no name: the number alone makes the badge (⚠️ à valider), never a name match.
  assertEquals(belongsTo({ name: '', city: '', active: true, people: [] }, 'Schmidt'), false);
});

Deno.test('TIN on Europa answers', () => {
  assertEquals(parseTin('<ns2:validStructure>true</ns2:validStructure><ns2:validSyntax>true</ns2:validSyntax>'), true);
  assertEquals(parseTin('<ns2:validStructure>true</ns2:validStructure><ns2:validSyntax>false</ns2:validSyntax>'), false);
  assertEquals(parseTin('<ns2:validStructure>false</ns2:validStructure>'), false);
  assertEquals(parseTin('<html>down</html>'), null);
});

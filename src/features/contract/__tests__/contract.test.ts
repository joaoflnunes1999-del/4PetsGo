import { cleanEquipment, cleanInsurance, contractHtml, handoverLabel, pledges, withoutContacts, type ContractDoc } from '../contract';

const doc: ContractDoc = {
  missionId: '4PG-7Q2K',
  createdOn: 'ven. 12 juin',
  owner: { name: 'Julie · @Julie41', address: '5 avenue Anatole France, 75007 Paris' },
  sitter: { name: 'Inès · @Ines41', place: 'Lausanne', level: 'Niveau Expert', home: 'Maison · 120 m² · jardin clos' },
  pets: [{ name: 'Pistache <b>', details: 'Beagle · mâle · 14 kg', id: '250 26 9600 123 456' }],
  start: 'sam. 20 juin',
  end: 'sam. 27 juin',
  service: 'Garde à domicile',
  handover: '18 h – 20 h',
  pledges: pledges('boarding'),
  instructions: ['Deux promenades par jour'],
  equipment: [{ name: 'Panier', qty: 1 }],
  price: [{ label: 'Prix de la garde', amount: '143,00 €' }],
  insurance: { owner: { insurer: 'MAIF', policy: 'A-123' } },
};

describe('contrat de garde (PDF)', () => {
  it('writes the hand-over window', () => {
    expect(handoverLabel('18-20')).toBe('18 h – 20 h');
    expect(handoverLabel('08-10')).toBe('8 h – 10 h');
    expect(handoverLabel(undefined)).toBeUndefined();
  });

  it('cleans the items and the insurance', () => {
    expect(cleanEquipment([{ name: '  Panier  bleu ', qty: 1 }, { name: '', qty: 2 }, { name: 'Croquettes', qty: 500 }, { name: 'Jouet', qty: 0 }])).toEqual([
      { name: 'Panier bleu', qty: 1 },
      { name: 'Croquettes', qty: 99 },
      { name: 'Jouet', qty: 1 },
    ]);
    expect(cleanEquipment(Array.from({ length: 30 }, (_, i) => ({ name: `Objet ${i}`, qty: 1 })))).toHaveLength(20);
    expect(cleanInsurance('  MAIF ', ' A-123 ')).toEqual({ insurer: 'MAIF', policy: 'A-123' });
    expect(cleanInsurance('', 'A-123')).toBeUndefined();
  });

  it('never keeps a phone number or an e-mail address in free text', () => {
    expect(withoutContacts('Appelez-moi au 06 12 34 56 78 ou julie@exemple.fr si besoin')).toBe('Appelez-moi au … ou … si besoin');
    expect(withoutContacts('+41 79 123 45 67')).toBe('…');
    expect(withoutContacts('3 mesures de croquettes à 18 h')).toBe('3 mesures de croquettes à 18 h');
  });

  it('commits each party, with the safe home only for a stay at the Pet Sitter’s', () => {
    expect(pledges('boarding').sitter.some((s) => s.includes('logement sûr'))).toBe(true);
    expect(pledges('homeVisits').sitter.some((s) => s.includes('logement sûr'))).toBe(false);
  });

  it('prints two copies, one for each member, with signature boxes and no contact details', () => {
    const html = contractHtml(doc, (s) => s);
    expect(html.match(/class="copy"/g)).toHaveLength(2);
    expect(html).toContain('Exemplaire du propriétaire');
    expect(html).toContain('Exemplaire du Pet Sitter');
    expect(html.match(/Lu et approuvé, signature/g)).toHaveLength(4);
    expect(html).toContain('Pistache &lt;b&gt;');
    expect(html).toContain('250 26 9600 123 456');
    expect(html).toContain('MAIF · A-123');
    expect(html).toContain('page-break-after:always');
    expect(html).not.toMatch(/@[a-z]+\.[a-z]|(\+|\b0)\d[ .]?\d{2}[ .]\d{2}[ .]\d{2}[ .]\d{2}\b/);
  });

  it('leaves lines for the full name, the phone number and the address of both members (phone never printed)', () => {
    const html = contractHtml(doc, (s) => s);
    expect(html.match(/Nom complet : <span class="blank"><\/span>/g)).toHaveLength(4);
    expect(html.match(/Téléphone : <span class="blank"><\/span>/g)).toHaveLength(4);
    expect(html.match(/class="hand">Adresse : /g)).toHaveLength(4);
  });

  it('leaves lines to fill by hand for what the app does not know', () => {
    const html = contractHtml({ ...doc, handover: undefined, owner: { name: 'Julie' }, pets: [{ name: 'Pistache', details: 'Beagle' }], equipment: [], insurance: {} }, (s) => s);
    expect((html.match(/class="blank"/g) ?? []).length).toBeGreaterThan(10);
    expect((html.match(/<td>☐<\/td>|<td><\/td><td><\/td><td>☐<\/td>/g) ?? []).length).toBeGreaterThan(0);
  });

  it('is translated sentence by sentence', () => {
    expect(contractHtml(doc, (s) => (s === 'Contrat de garde' ? 'Contrato de guarda' : s))).toContain('Contrato de guarda');
  });
});

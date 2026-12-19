import { accountingSheets, stackBars, type AdminDashboard, type AdminGrowth, type AdminInsights, type AdminSeries, type TipLine } from '../admin';
import { buildXlsx, colName, crc32, sheetName, zipStore } from '../xlsx';

/** Reads back a stored zip: name → text. */
function unzip(bytes: Uint8Array): Record<string, string> {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const out: Record<string, string> = {};
  let p = 0;
  while (v.getUint32(p, true) === 0x04034b50) {
    const method = v.getUint16(p + 8, true);
    const crc = v.getUint32(p + 14, true);
    const size = v.getUint32(p + 18, true);
    const nameLen = v.getUint16(p + 26, true);
    const extra = v.getUint16(p + 28, true);
    const name = new TextDecoder().decode(bytes.slice(p + 30, p + 30 + nameLen));
    const start = p + 30 + nameLen + extra;
    const data = bytes.slice(start, start + size);
    expect(method).toBe(0);
    expect(crc32(data)).toBe(crc);
    out[name] = new TextDecoder().decode(data);
    p = start + size;
  }
  expect(v.getUint32(p, true)).toBe(0x02014b50);
  return out;
}

describe('xlsx writer', () => {
  it('computes the standard CRC-32', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });

  it('names columns and sheets the way Excel wants', () => {
    expect([colName(0), colName(25), colName(26), colName(27), colName(701)]).toEqual(['A', 'Z', 'AA', 'AB', 'ZZ']);
    const taken = new Set<string>();
    expect(sheetName('Par mois', taken)).toBe('Par mois');
    expect(sheetName('par mois', taken)).toBe('par mois 2');
    expect(sheetName('a/b:c?'.padEnd(40, 'x'), taken)).toHaveLength(31);
  });

  it('writes a workbook with its sheets, header style, amounts and escaped text', () => {
    const files = unzip(
      buildXlsx([
        { name: 'Résumé', rows: [['Indicateur', 'Valeur'], ['Payé <b> & co', { amount: 1234.5 }], ['Owners', 12]] },
        { name: 'Missions', rows: [['Mission'], ['4PG-ABC']] },
      ]),
    );
    expect(Object.keys(files)).toEqual(
      expect.arrayContaining(['[Content_Types].xml', 'xl/workbook.xml', 'xl/styles.xml', 'xl/worksheets/sheet1.xml', 'xl/worksheets/sheet2.xml']),
    );
    expect(files['xl/workbook.xml']).toContain('name="Résumé"');
    const s1 = files['xl/worksheets/sheet1.xml'];
    expect(s1).toContain('<c r="A1" t="inlineStr" s="1">');
    expect(s1).toContain('Payé &lt;b&gt; &amp; co');
    expect(s1).toContain('<c r="B2" s="2"><v>1234.5</v></c>');
    expect(s1).toContain('<c r="B3" s="3"><v>12</v></c>');
    expect(s1).toContain('state="frozen"');
  });

  it('keeps the zip readable for any number of entries', () => {
    const z = zipStore([{ name: 'a.txt', data: new TextEncoder().encode('hello') }]);
    expect(unzip(z)['a.txt']).toBe('hello');
  });
});

describe('accounting workbook', () => {
  const money = { paid: 10000, refunded: 0, owner_fees: 500, commissions: 300, to_sitters: 9200, held: 0 };
  const zero = { requests: 0, accepted: 0, awaiting_payment: 0, validated: 0, in_progress: 0, completed: 0, cancelled_owner: 0, cancelled_sitter: 0 };
  const dashboard = {
    users: { owners: 3, sitters: 2, new_owners: 1, new_sitters: 1, deleted: 0 },
    pets: { dogs: 2, cats: 1 },
    money: { EUR: money, CHF: { ...money, paid: 0 } },
    missions: { boarding: zero, homeVisits: zero, dogWalking: zero },
  } as unknown as AdminDashboard;
  const insights = {
    countries: [{ country: 'FR', members: 4, owners: 3, sitters: 1, paid_missions: 2 }],
  } as unknown as AdminInsights;
  const series: AdminSeries = {
    months: [{ month: '2026-12', new_owners: 1, new_sitters: 1, requests: 4, paid_missions: 2, completed: 1, cancelled: 0, money: { EUR: { paid: 10000, owner_fees: 500, commissions: 300, to_sitters: 9200, refunded: 0 }, CHF: { paid: 0, owner_fees: 0, commissions: 0, to_sitters: 0, refunded: 0 } } }],
    days: [],
  };
  const point = { at: '2026-12', owners: 2, sitters: 1, deleted: 1, pets_added: 3, pets_removed: 1, pro_monthly: 1, pro_yearly: 0, pro_gift: 0, club_monthly: 0, club_yearly: 1, club_gift: 1, pro_ended: 0, club_ended: 1 };
  const growth = {
    unit: 'month',
    points: [point],
    species_added: { dog: 2, cat: 1 },
    species_removed: { cat: 1 },
    totals: { owners: 3, sitters: 2, pets: 3, species: { dog: 2, cat: 1 }, club: 1, club_monthly: 0, club_yearly: 1, club_ending: 0, pro: 1, pro_monthly: 1, pro_yearly: 0, pro_ending: 0, mrr_cents: 1405, ended_30d: 1, started_30d: 2, paid_live: 2 },
  } as AdminGrowth;
  const tips: TipLine[] = [
    { request_id: '4PG-ABC', paid_at: '2026-12-14', transferred_at: '2026-12-14', country: 'FR', currency: 'EUR', status: 'transferred', amount: 1000, fee: 75, net: 925 },
    { request_id: '4PG-DEF', paid_at: '2026-12-15', transferred_at: null, country: 'FR', currency: 'EUR', status: 'reversed', amount: 500, fee: 50, net: 450 },
  ];
  const missions = [
    { request_id: '4PG-ABC', created: '2026-12-01', paid_at: '2026-12-01', start: '2026-12-10', end: '2026-12-12', ended_at: null, service: 'boarding' as const, country: 'FR', currency: 'EUR' as const, status: 'confirmed', price: 9000, owner_fee: 450, owner_fee_refund: 0, commission_rate: 0.05, commission: 0, sitter_earned: 0, refund: 0, paid: 9450, owner_club: false, cancelled_by: null },
  ];

  it('has a summary, months by currency, missions, tips apart, members, subscriptions and the countries', () => {
    const sheets = accountingSheets({ dashboard, insights, series, growth, missions, tips, from: '2026-01-01', to: '2026-12-31' });
    expect(sheets.map((s) => s.name)).toEqual(['Résumé', 'Par mois', 'Missions', 'Pourboires', 'Membres et animaux', 'Abonnements', 'Par pays']);
    const monthly = sheets[1].rows;
    expect(monthly).toHaveLength(2); // the empty CHF month is left out
    expect(monthly[1].slice(0, 3)).toEqual(['2026-12', 'EUR', 2]);
    expect(monthly[1][8]).toEqual({ amount: 8 });
    // Tips in their own columns, never in the missions' money (the disputed one left out).
    expect(monthly[1].slice(11, 15)).toEqual([1, { amount: 10 }, { amount: 0.75 }, { amount: 9.25 }]);
    expect(monthly[1][5]).toEqual({ amount: 100 });
    expect(sheets[2].rows[1]).toEqual(expect.arrayContaining(['4PG-ABC', 'Garde', 'Payée', { amount: 94.5 }, 'Non']));
    expect(sheets[3].rows).toHaveLength(3);
    expect(sheets[3].rows[2]).toEqual(['4PG-DEF', '2026-12-15', null, 'FR', 'EUR', 'Annulé (litige)', { amount: 5 }, { amount: 0.5 }, { amount: 4.5 }]);
    expect(sheets[0].rows).toContainEqual(['Abonnements, revenu mensuel estimé (€)', { amount: 14.05 }]);
    expect(sheets[0].rows).toContainEqual(['Frais de paiement des pourboires (EUR)', { amount: 0.75 }]);
    expect(sheets[4].rows[1]).toEqual(['2026-12', 2, 1, 1, 3, 1]);
    expect(sheets[5].rows[1]).toEqual(['2026-12', 1, 0, 1, 1, 0, 1, 0, 0]);
    expect(sheets[6].rows[1]).toEqual(['FR', 4, 3, 1, 2, 1, { amount: 10 }]);
    expect(JSON.stringify(sheets)).not.toMatch(/@|first_name|handle/);
  });

  it('stacks two series against the tallest bar', () => {
    expect(stackBars(['a', 'b'], [2, 1], [2, 0])).toEqual([
      { label: 'a', a: 2, b: 2, ratioA: 0.5, ratioB: 0.5 },
      { label: 'b', a: 1, b: 0, ratioA: 0.25, ratioB: 0 },
    ]);
  });
});

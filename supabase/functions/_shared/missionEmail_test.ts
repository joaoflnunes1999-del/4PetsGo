import { assert, assertEquals } from 'jsr:@std/assert@1';

import { EMAIL_LANGS } from './lang.ts';
import { missionEmail, type MissionDetails } from './missionEmail.ts';

const details = (over: Partial<MissionDetails> = {}): MissionDetails => ({
  request_id: '4PG-ZKLNQX',
  owner_id: '00000000-0000-0000-0000-000000000001',
  service: 'boarding',
  start_date: '2026-12-30',
  end_date: '2027-01-01',
  days: 3,
  trial_date: null,
  pets: ['Moka', 'Pistache'],
  owner: { email: 'ana@example.com', first_name: 'Ana <b>', handle: 'Ana12', language: 'pt', country: 'FR', address: { street: '5 avenue Anatole France', postal_code: '75007', town: 'Paris', country: 'FR' } },
  sitter: { email: 'paul@example.com', first_name: 'Paul', handle: 'Paul34', language: null, country: 'FR', address: { street: '12 rue des Lilas', postal_code: '75011', town: 'Paris', country: 'FR' } },
  ...over,
});

Deno.test('each party receives the other one’s address, in their own language', () => {
  const owner = missionEmail(details(), 'owner')!;
  assertEquals(owner.to, 'ana@example.com');
  assertEquals(owner.lang, 'pt');
  assert(owner.html.includes('12 rue des Lilas, 75011 Paris'), 'owner gets the sitter address');
  assert(!owner.html.includes('Anatole'), 'not their own');
  assert(owner.html.includes('@Paul34'));
  assert(owner.subject.startsWith('Missão confirmada'));
  assert(!owner.html.includes('<b>'), 'name escaped');
  const sitter = missionEmail(details(), 'sitter')!;
  assertEquals(sitter.lang, 'fr');
  assert(sitter.html.includes('5 avenue Anatole France, 75007 Paris'), 'sitter gets the owner address');
  assert(sitter.text.includes('Le propriétaire a reçu votre adresse.'));
});

Deno.test('the packing list is for the Owner of a boarding only', () => {
  assert(missionEmail(details(), 'owner')!.text.includes('A comida e as taças'));
  assert(!missionEmail(details(), 'sitter')!.text.includes('nourriture'));
  assert(!missionEmail(details({ service: 'homeVisits' }), 'owner')!.text.includes('A comida'));
});

Deno.test('every language is complete, with the mission link and no placeholder left', () => {
  for (const lang of EMAIL_LANGS) {
    for (const to of ['owner', 'sitter'] as const) {
      const d = details({ trial_date: '2026-12-20' });
      d[to] = { ...d[to], language: lang };
      const m = missionEmail(d, to)!;
      assertEquals(m.lang, lang);
      assert(!/\{\w+\}/.test(m.html + m.text + m.subject), `${lang}/${to}: placeholder left`);
      assert(m.html.includes(`https://4petsgo.com/mission/4PG-ZKLNQX?lang=${lang}`));
      assert(m.html.includes('2026'), lang);
    }
  }
});

Deno.test('no e-mail without an address to write to or for a closed account; missing address said plainly', () => {
  const d = details();
  d.owner = { ...d.owner, email: null };
  assertEquals(missionEmail(d, 'owner'), undefined);
  const closed = details();
  closed.sitter = { ...closed.sitter, deleted: true };
  assertEquals(missionEmail(closed, 'sitter'), undefined);
  const noAddr = details();
  noAddr.sitter = { ...noAddr.sitter, address: null };
  assert(missionEmail(noAddr, 'owner')!.text.includes('Ainda não indicada'));
});

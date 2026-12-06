import { assert, assertEquals } from 'jsr:@std/assert@1';

import { giftEmail, giftLang, GIFT_LANGS } from './giftEmail.ts';

Deno.test('the gift e-mail exists in every app language, with the duration, the end date and no raw markup', () => {
  for (const lang of GIFT_LANGS) {
    for (const kind of ['club', 'pro'] as const) {
      const m = giftEmail({ kind, lang, firstName: 'Léa <b>', months: 3, until: '2027-03-06T12:00:00Z' });
      assert(m.subject.length > 5);
      assert(m.html.includes('2027'), lang);
      assert(!m.html.includes('<b>'), 'first name escaped');
      assert(m.html.includes(`/${kind === 'club' ? 'owner-club' : 'pro'}?lang=${lang}`));
      assert(!m.html.includes('{'), `${lang}: placeholder left`);
      assert(m.text.includes('Léa'));
    }
  }
});

Deno.test('language: the app one, else the country, else French', () => {
  assertEquals(giftLang('pt', 'FR'), 'pt');
  assertEquals(giftLang(null, 'DE'), 'de');
  assertEquals(giftLang(undefined, 'CH'), 'fr');
  assertEquals(giftLang('xx'), 'fr');
});

Deno.test('one year reads as a year', () => {
  assert(giftEmail({ kind: 'pro', lang: 'fr', firstName: 'A', months: 12, until: '2027-12-06T12:00:00Z' }).html.includes('1 an'));
  assert(giftEmail({ kind: 'pro', lang: 'en', firstName: '', months: 1, until: '2027-01-06T12:00:00Z' }).html.includes('1 month'));
});

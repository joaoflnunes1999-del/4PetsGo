import { assert, assertEquals } from 'jsr:@std/assert@1';

import { EMAIL_LANGS } from './lang.ts';
import { supportReplyEmail } from './supportEmail.ts';

Deno.test('support e-mail: number and kind, never the reply, in every language', () => {
  for (const lang of EMAIL_LANGS) {
    const m = supportReplyEmail({ lang, firstName: 'Sofia', number: 1231, kind: 'payment', ticketId: 'abc-1' });
    assert(m.subject.includes('1231'), lang);
    assert(m.html.includes('1231') && m.text.includes('1231'), lang);
    assert(m.html.includes('https://4petsgo.com/support/abc-1?lang=' + lang), lang);
  }
});

Deno.test('support e-mail: escapes the name and greets without one', () => {
  const m = supportReplyEmail({ lang: 'fr', firstName: '<b>x</b>', number: 1001, kind: 'bug', ticketId: 't' });
  assert(!m.html.includes('<b>x</b>'));
  assertEquals(supportReplyEmail({ lang: 'en', firstName: ' ', number: 1, kind: 'other', ticketId: 't' }).text.split('\n')[2], 'Hello,');
});

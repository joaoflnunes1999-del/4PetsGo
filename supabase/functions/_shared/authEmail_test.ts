import { assert, assertEquals, assertStringIncludes } from 'jsr:@std/assert@1';

import { authEmail, authLang, authLink, checkHook, linkOrigin, verifyHook, AUTH_LANGS } from './authEmail.ts';

Deno.test('links stay on our domains and carry the token hash', () => {
  assertEquals(authLink('signup', 'abc', 'https://4petsgo.com/auth/callback'), 'https://4petsgo.com/auth/callback?token_hash=abc&type=signup');
  assertEquals(authLink('recovery', 'h', 'https://4petsgo.com/auth/reset'), 'https://4petsgo.com/auth/reset?token_hash=h&type=recovery');
  assertEquals(authLink('signup', 'x', 'fourpetsgo://auth/callback'), 'fourpetsgo://auth/callback?token_hash=x&type=signup');
  assertEquals(linkOrigin('https://4petsgo.com/auth/callback'), 'https://4petsgo.com');
  assertEquals(linkOrigin('https://4petsgo.app/auth/callback'), 'https://4petsgo.com');
  assertEquals(linkOrigin('https://evil.example/https://4petsgo.com'), 'https://4petsgo.com');
  assertEquals(linkOrigin('https://4petsgo.com.evil.example/x'), 'https://4petsgo.com');
  assertEquals(linkOrigin(undefined), 'https://4petsgo.com');
});

Deno.test('language: profile, then sign-up, then country, else French', () => {
  assertEquals(authLang('pt', 'de'), 'pt');
  assertEquals(authLang(null, 'de'), 'de');
  assertEquals(authLang(null, undefined, 'ES'), 'es');
  assertEquals(authLang(null, 'xx', 'CH'), 'fr');
});

Deno.test('every language and action builds, with a text version and no Supabase address', () => {
  for (const lang of AUTH_LANGS) {
    for (const action of ['signup', 'recovery', 'magiclink', 'email_change', 'invite'] as const) {
      const m = authEmail({ action, lang, firstName: 'Julie', link: authLink(action, 'tok', 'https://4petsgo.com/auth/callback') });
      assert(m.subject.includes('4PetsGo'), `${lang} ${action}`);
      assertStringIncludes(m.html, 'https://4petsgo.com/auth/');
      assertStringIncludes(m.text, 'Julie');
      assert(!m.html.includes('supabase.co'));
    }
    const code = authEmail({ action: 'reauthentication', lang, code: '123456' });
    assertStringIncludes(code.html, '123456');
  }
  assertStringIncludes(authEmail({ action: 'signup', lang: 'pt', link: 'https://4petsgo.com/x' }).html, 'Confirmar o meu endereço');
  assert(!authEmail({ action: 'signup', lang: 'fr', firstName: '<b>x</b>', link: 'https://4petsgo.com/x' }).html.includes('<b>x</b>'));
});

Deno.test('hook signature: valid, wrong secret, too old', async () => {
  const raw = crypto.getRandomValues(new Uint8Array(24));
  const secretValue = `v1,whsec_${btoa(String.fromCharCode(...raw))}`;
  const body = '{"a":1}';
  const ts = String(Math.floor(Date.now() / 1000));
  const key = await crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`msg_1.${ts}.${body}`)))));
  const h = new Headers({ 'webhook-id': 'msg_1', 'webhook-timestamp': ts, 'webhook-signature': `v1,${sig}` });
  assert(await verifyHook(secretValue, h, body));
  assert(!(await verifyHook(secretValue, h, '{"a":2}')));
  assert(!(await verifyHook(`v1,whsec_${btoa('other-secret-other-secret')}`, h, body)));
  assert(!(await verifyHook(secretValue, h, body, Date.now() + 10 * 60_000)));
  // However the secret was pasted: quotes, spaces, without « v1, », bare, with an older one (rotation).
  const bare = secretValue.replace('v1,whsec_', '');
  for (const v of [` "${secretValue}" \n`, `whsec_${bare}`, bare, `v1,whsec_${btoa('old-secret-old-secret-x')} | ${secretValue}`]) {
    assertEquals(await checkHook(v, h, body), 'ok', v.slice(0, 12));
  }
  assertEquals(await checkHook('', h, body), 'no_key');
  assertEquals(await checkHook(secretValue, new Headers(), body), 'missing_headers');
});

import { CLIENT_LIMITS, createLimiter, RateLimitError, requestKind } from '../rateLimiter';
import { cleanEmail, cleanJson, cleanText, digitsOnly, stripInvisible } from '../sanitize';

describe('sanitize', () => {
  it('removes invisible, control and direction-override characters, tags; trims', () => {
    expect(cleanText('  Ju\u200Blie\u202E  ')).toBe('Julie');
    expect(cleanText('Bonjour\u0007 <b>Inès</b><script>x()</script>')).toBe('Bonjour Inèsx()');
  });
  it('keeps "<3" and comparisons', () => {
    expect(cleanText("Je t'aime <3 et 2 < 5")).toBe("Je t'aime <3 et 2 < 5");
  });
  it('single line vs multi-line', () => {
    expect(cleanText('a\n\tb   c')).toBe('a b c');
    expect(cleanText('ligne 1  \r\n\r\n\r\n\r\nligne 2', { multiline: true })).toBe('ligne 1\n\nligne 2');
  });
  it('normalizes to NFC and clamps to the maximum length', () => {
    expect(cleanText('Zoé')).toBe('Zoé');
    expect(cleanText('abcdef', { maxLength: 3 })).toBe('abc');
  });
  it('cleans JSON strings and keys, keeps numbers', () => {
    expect(cleanJson({ traits: [' <i>calme</i> '], 'note\u200B': 3 })).toEqual({ traits: ['calme'], note: 3 });
  });
  it('while typing, only strips invisible characters', () => {
    expect(stripInvisible('Bon\u200Bjour  ')).toBe('Bonjour  ');
  });
  it('e-mails and digits', () => {
    expect(cleanEmail('  Julie.Martin @Exemple.FR ')).toBe('julie.martin@exemple.fr');
    expect(digitsOnly('75 011-x', 5)).toBe('75011');
  });
});

describe('rate limiter', () => {
  it('refuses beyond the limit, then allows again after the window', () => {
    let t = 0;
    const limiter = createLimiter({ write: { max: 2, windowMs: 1000 } }, () => t);
    limiter.take(['write']);
    limiter.take(['write']);
    expect(() => limiter.take(['write'])).toThrow(RateLimitError);
    t = 1001;
    expect(() => limiter.take(['write'])).not.toThrow();
  });
  it('a refused request is not counted, and every key must have room', () => {
    let t = 0;
    const limiter = createLimiter({ write: { max: 5, windowMs: 1000 }, daily: { max: 1, windowMs: 10_000 } }, () => t);
    limiter.take(['write', 'daily']);
    expect(() => limiter.take(['write', 'daily'])).toThrow(RateLimitError);
    t = 10_001;
    expect(() => limiter.take(['write', 'daily'])).not.toThrow();
  });
  it('classifies backend requests', () => {
    expect(requestKind('https://x.supabase.co/auth/v1/otp', 'POST')).toBe('auth');
    expect(requestKind('https://x.supabase.co/rest/v1/pets?select=*')).toBe('read');
    expect(requestKind('https://x.supabase.co/rest/v1/rpc/handle_available', 'POST')).toBe('write');
    expect(requestKind('https://x.supabase.co/functions/v1/send-email', 'POST')).toBe('function');
    expect(CLIENT_LIMITS.auth.max).toBeLessThan(CLIENT_LIMITS.read.max);
  });
});

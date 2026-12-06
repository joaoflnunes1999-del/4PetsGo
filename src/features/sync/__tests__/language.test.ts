import { profileRow } from '../rows';

describe('profileRow language', () => {
  it('sends the app language with the profile when known, never an empty one', () => {
    const p = { firstName: 'Julie', handle: 'Julie41', cityId: 'paris' };
    expect(profileRow('u', 'owner', p, 'pt').language).toBe('pt');
    expect('language' in profileRow('u', 'owner', p)).toBe(false);
  });
});

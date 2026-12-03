import { profileFromMetadata } from '../socialProfile';

describe('profile from a Google account', () => {
  it('takes given and family names, the e-mail and the photo', () => {
    expect(profileFromMetadata({ given_name: 'Joao', family_name: 'Nunes', full_name: 'Joao Nunes', picture: 'https://lh3.googleusercontent.com/a/x' }, 'Joao@Gmail.com')).toEqual({
      email: 'joao@gmail.com',
      firstName: 'Joao',
      lastName: 'Nunes',
      avatarUrl: 'https://lh3.googleusercontent.com/a/x',
    });
  });

  it('splits the full name when the parts are missing, and never keeps a non-https photo', () => {
    expect(profileFromMetadata({ full_name: 'Marie Claire Dupont', avatar_url: 'http://x/y.jpg' }, 'm@x.fr')).toEqual({
      email: 'm@x.fr',
      firstName: 'Marie',
      lastName: 'Claire Dupont',
      avatarUrl: undefined,
    });
    expect(profileFromMetadata(undefined, undefined)).toEqual({ email: '', firstName: '', lastName: '', avatarUrl: undefined });
  });
});

describe('accountKind and signedInLabel', () => {
  const { accountKind, signedInLabel } = jest.requireActual('../socialProfile') as typeof import('../socialProfile');
  it('knows an e-mail account already has its password', () => {
    expect(accountKind({ provider: 'email', providers: ['email'] })).toEqual({ provider: 'email', hasPassword: true });
    expect(accountKind({ provider: 'google', providers: ['google'] })).toEqual({ provider: 'google', hasPassword: false });
    expect(accountKind({ provider: 'google', providers: ['google', 'email'] })).toEqual({ provider: 'google', hasPassword: true });
    expect(accountKind(undefined)).toEqual({ provider: undefined, hasPassword: false });
  });
  it('names the way in', () => {
    expect(signedInLabel({ email: 'a@b.fr', provider: 'google' })).toBe('Connecté avec Google · a@b.fr');
    expect(signedInLabel({ email: 'a@b.fr', provider: 'apple' })).toBe('Connecté avec Apple · a@b.fr');
    expect(signedInLabel({ email: 'a@b.fr', provider: 'email' })).toBe('Connecté · a@b.fr');
    expect(signedInLabel({ email: '' })).toBe('Vous êtes connecté.');
  });
});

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

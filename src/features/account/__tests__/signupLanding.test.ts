import { FIRST_PET_PATH, signupLanding } from '../signupLanding';

describe('signupLanding (e-mail link opened in another browser)', () => {
  it('sends a new Owner rebuilt from the account to the first animal', () => {
    expect(signupLanding('owner', 0)).toBe(FIRST_PET_PATH);
  });
  it('leaves an Owner who already has an animal, a Pet Sitter and a normal sign-in alone', () => {
    expect(signupLanding('owner', 1)).toBeUndefined();
    expect(signupLanding('sitter', 0)).toBeUndefined();
    expect(signupLanding(undefined, 0)).toBeUndefined();
  });
});

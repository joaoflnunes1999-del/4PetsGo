/**
 * Where a sign-up continues once its e-mail link opened a session (founder's report of 21/12/2026: the link opened
 * in another browser, e.g. from the Gmail app on an iPhone, sent a new Owner to the home screen and the steps of the
 * first animal were never shown). The browser of the sign-up remembers the next step itself (`authPending.next`);
 * any other browser rebuilds the profile from the copy kept in the account (`restoredRole`), and an Owner rebuilt
 * that way without an animal carries on with « Son espèce ». Pure and tested.
 */
export const FIRST_PET_PATH = '/pet/new?onboarding=1';

export function signupLanding(restoredRole: 'owner' | 'sitter' | undefined, petCount: number): string | undefined {
  return restoredRole === 'owner' && petCount === 0 ? FIRST_PET_PATH : undefined;
}

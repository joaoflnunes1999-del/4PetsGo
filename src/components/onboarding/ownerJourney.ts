/**
 * Sign-up is one journey with one progress bar (founder's requests of 17/12/2026), starting on the choice « Comment
 * allez-vous utiliser 4PetsGo ? » (step 1). Owner: three slides for the member (Vous · Votre compte · Votre adresse),
 * then four for the first pet (Son espèce · Son nom · Son profil · Ses soins). Pet Sitter: seven slides after the
 * choice. Both make 8 steps.
 */
export const SIGNUP_STEPS = 8;
export const OWNER_JOURNEY_STEPS = SIGNUP_STEPS;
/** The Pet Sitter has one more step, « Votre statut » (29/12/2026): 9. */
export const SITTER_SIGNUP_STEPS = SIGNUP_STEPS + 1;
/** Step of the first slide after the choice (the member's name). */
export const FIRST_MEMBER_STEP = 2;
/** Step of the first pet slide. */
export const FIRST_PET_STEP = 5;

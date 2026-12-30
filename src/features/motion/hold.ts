/**
 * « Supprimer » held to confirm (founder's request of 30/12/2026, mock-up approved): while pressed, red fills the
 * button from left to right in 1.4 s; released too early, it empties twice as fast.
 */
export const HOLD_MS = 1400;
export const RELEASE_MS = HOLD_MS / 2;
/** How long « Supprimé » stays before the action runs (the eye catches the word). */
export const DONE_PAUSE_MS = 450;

/** Time left to fill from `progress` (0–1), and to empty back to 0. */
export const fillTime = (progress: number) => Math.max(0, (1 - progress) * HOLD_MS);
export const emptyTime = (progress: number) => Math.max(0, progress * RELEASE_MS);

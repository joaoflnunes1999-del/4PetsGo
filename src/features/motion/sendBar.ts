/** The send button that becomes a progress bar (30/12/2026): its timings and the bar's thickness. */
export const BAR_HEIGHT = 6;
export const FLATTEN_MS = 380;
/** While the server has not answered, the bar fills to 85 % at most, so it never claims more than it knows. */
export const PENDING_LEVEL = 0.85;
export const PENDING_MS = 1200;
/** « Envoyé » with its tick stays this long before the screen moves on. */
export const DONE_HOLD_MS = 900;

/**
 * Motion rule 3 (17/12/2026): in a form in several steps, the next step comes in from the right and the previous one
 * from the left (never a fade). Each step is its own screen, so the direction comes from the step shown before. Pure.
 */
/** `path`: the screen; a step on another screen comes with that screen's own transition, so it does not slide again. */
export type Journey = { step: number; steps: number; path: string };

/** +1 = forward (enters from the right), -1 = back (enters from the left), 0 = the first screen of a journey. */
export function slideDirection(previous: Journey | undefined, next: Journey): -1 | 0 | 1 {
  if (!previous || previous.path !== next.path || previous.steps !== next.steps || previous.step === next.step) return 0;
  return next.step > previous.step ? 1 : -1;
}

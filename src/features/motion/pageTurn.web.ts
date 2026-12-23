import { sweepPage } from '@/components/liquid-glass/glass-sweep';

/** The brand's colours for the wave, from the back of its wake to its front: forest, leaf, gold, cream. */
const BRAND_WAVE = ['#1A4029', '#3A7A52', '#EFA43A', '#FFF1DA'] as const;

let pointer = { x: 0, y: 0 };
if (typeof window !== 'undefined') window.addEventListener('pointerdown', (e) => (pointer = { x: e.clientX, y: e.clientY }), { capture: true, passive: true });

/**
 * Web beta (23/12/2026): the page turns behind Liquid Glass UI's wave of colour (sweepPage), a ring that opens from
 * where the member pressed. `false` when it cannot play (reduced motion, no WebGL2, no view transitions): the caller
 * turns the page itself, as on the phone.
 */
export function turnPage(change: () => void): boolean {
  const at = pointer.x || pointer.y ? pointer : { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  return sweepPage({ at, from: 'center', colors: BRAND_WAVE, work: Promise.resolve(), change });
}

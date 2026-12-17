/**
 * Motion rule 7 (17/12/2026): only the first tooltip waits; while the pointer goes on to the next ones right after,
 * they show at once (like macOS and the best web apps). Pure and tested; the state is shared by every tooltip.
 */
export const TOOLTIP_DELAY_MS = 300;
/** After a tooltip closes, the next one within this time shows without waiting. */
export const TOOLTIP_WARM_MS = 600;

/** How long the next tooltip waits, given when the last one was hidden (undefined: none shown yet). */
export function tooltipDelay(now: number, lastHiddenAt: number | undefined): number {
  return lastHiddenAt !== undefined && now - lastHiddenAt < TOOLTIP_WARM_MS ? 0 : TOOLTIP_DELAY_MS;
}

let lastHidden: number | undefined;
/** Remembers that a tooltip was just hidden (the next one is then "warm"). */
export const tooltipHidden = (now = Date.now()) => {
  lastHidden = now;
};
/** The delay for a tooltip asked for now. */
export const nextTooltipDelay = (now = Date.now()) => tooltipDelay(now, lastHidden);

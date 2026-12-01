/**
 * Responsive web layout (web app, phase 2): the same screens as the iPhone app, laid out for the window.
 * - phone   (< 768 px): exactly the iPhone layout (floating tab bar, one column);
 * - tablet  (768–1199 px): side navigation, wider column, centred dialogs instead of bottom sheets;
 * - desktop (≥ 1200 px): the same with more room (two panes, 3-column grids).
 * Native builds are always `phone`: the iPhone app never changes.
 */
export type Breakpoint = 'phone' | 'tablet' | 'desktop';

export const BREAKPOINTS = { tablet: 768, desktop: 1200 } as const;

export function breakpointFor(width: number, isWeb: boolean): Breakpoint {
  if (!isWeb) return 'phone';
  if (width >= BREAKPOINTS.desktop) return 'desktop';
  if (width >= BREAKPOINTS.tablet) return 'tablet';
  return 'phone';
}

/** Maximum width of a screen's content column: reading width for forms, more for grids (`wide`). */
export function contentMaxWidth(bp: Breakpoint, wide = false): number {
  if (bp === 'phone') return 560;
  if (bp === 'tablet') return wide ? 960 : 720;
  return wide ? 1180 : 820;
}

/** Columns of a card grid (pets, sitters) for the available width. */
export const gridColumns = (bp: Breakpoint) => (bp === 'desktop' ? 3 : bp === 'tablet' ? 2 : 1);

/** Width of the side navigation that replaces the tab bar on tablet and desktop. */
export const sideNavWidth = (bp: Breakpoint) => (bp === 'desktop' ? 248 : 104);

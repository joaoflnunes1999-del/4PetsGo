import { themeMode } from '@/theme';

/**
 * Logo T3 (founder's choice of 30/12/2026): the cream square with the paw above « 4PetsGo » (« 4Pets » deep brown,
 * « Go » terracotta), on a transparent ground, drawn by `scripts/brand-assets.mjs`. It lives on the showcase pages,
 * then glides to the centre of the screen and becomes the entry screen's logo. At night, « 4Pets » in cream and « Go »
 * in a lighter terracotta, so they read on the dark ground.
 */
const DAY_LOGO = require('@/assets/images/logo-welcome.png');
const NIGHT_LOGO = require('@/assets/images/logo-welcome-night.png');
export const brandLogo = () => (themeMode() === 'dark' ? NIGHT_LOGO : DAY_LOGO);
export const BRAND_LOGO_RATIO = 1478 / 1548;

/** Logo width on the showcase pages (top centre). */
export const INTRO_LOGO_WIDTH = 92;

/** Where the cream square sits in the stacked logo image (scripts/brand-assets.mjs): its centre and its width. */
export const LOGO_TILE = { cx: 0.5, cy: 0.341, w: 760 / 1548 } as const;

/**
 * Logo width on the entry screen (shared with the showcase hand-off so both ends match exactly): the cream square
 * about 64 pt on a phone (approved mock-up of 30/12/2026), up to 84 pt on tall screens, never more than a fifth of
 * the height.
 */
export function welcomeLogoWidth(width: number, height: number, insetTop: number): number {
  const h = height - insetTop;
  const tile = Math.max(52, Math.min(84, h * 0.08, width * 0.2));
  return tile / LOGO_TILE.w;
}

/**
 * The logo square of 4petsgo.com's header (`site/landing.css`, `.brand .tile`): its centre and size in CSS px from the
 * top left of the window. « Me connecter » on the site opens the entry screen with `from=site`: the logo starts there,
 * glides to the centre of the screen, then settles in its place (founder's request of 30/12/2026).
 */
export const SITE_LOGO_TILE = { x: 44, y: 36, size: 40 } as const;

/** Duration of the showcase → entry hand-off (logo to the centre, then to its place). */
export const HANDOFF_MS = 700;
export const ARRIVE_MS = 650;
/**
 * From the site: one curved glide, corner → centre → its place, with no pause. 0.55 s felt too fast, then 0.95 s with a
 * soft start and a long settle (founder's requests of 31/12/2026: fast, then « more natural »).
 */
export const SITE_GLIDE_MS = 950;

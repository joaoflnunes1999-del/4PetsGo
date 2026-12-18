import { layout, themeMode } from '@/theme';

/**
 * The founder's logo without its tile (03/12/2026): cream house and paw, "4Pets" in forest, "Go" in cream,
 * on a transparent ground. It lives on the showcase pages, then glides to the centre of the screen and
 * becomes the entry screen's logo. At night (18/12/2026), "4Pets" in mint so it reads on the dark ground.
 */
const DAY_LOGO = require('@/assets/images/logo-welcome.png');
const NIGHT_LOGO = require('@/assets/images/logo-welcome-night.png');
export const brandLogo = () => (themeMode() === 'dark' ? NIGHT_LOGO : DAY_LOGO);
export const BRAND_LOGO_RATIO = 739 / 774;

/** Logo width on the showcase pages (top centre). */
export const INTRO_LOGO_WIDTH = 92;

/** Logo width on the entry screen (shared with the showcase hand-off so both ends match exactly). */
export function welcomeLogoWidth(width: number, height: number, insetTop: number): number {
  const w = Math.min(width, layout.maxContentWidth + 40);
  // On short screens the logo shrinks, so the accent strokes never touch the top edge and the happy pets always
  // keep room under the tagline (founder's requests of 02/12/2026: the bubbles must stay, and be big enough; the
  // tagline must be readable): 26 % of the height from 820 pt, down to 17 % at 560 pt and below.
  const h = height - insetTop;
  const share = 0.17 + 0.09 * Math.min(1, Math.max(0, (h - 560) / 260));
  return Math.min(w * 0.5, h * share);
}

/** Duration of the showcase → entry hand-off (logo to the centre, then to its place). */
export const HANDOFF_MS = 700;
export const ARRIVE_MS = 650;

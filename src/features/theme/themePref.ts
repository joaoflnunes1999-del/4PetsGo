import type { ThemeMode } from '@/theme';

/** The member's choice (night mode, 18/12/2026): follow the phone, always day, or always night. */
export type ThemePref = 'auto' | 'light' | 'dark';

export const THEME_PREFS: readonly ThemePref[] = ['auto', 'light', 'dark'];

export const isThemePref = (value: unknown): value is ThemePref => typeof value === 'string' && (THEME_PREFS as readonly string[]).includes(value);

/** Day or night for a choice and the phone's own setting (`null` when the phone says nothing: day). */
export function effectiveTheme(pref: ThemePref | undefined, system: string | null | undefined): ThemeMode {
  if (pref === 'light' || pref === 'dark') return pref;
  return system === 'dark' ? 'dark' : 'light';
}

/**
 * The theme shown on `path`: a sign-in return (`/auth/…`) keeps the one already shown until it is done, because
 * switching remounts the screens and the page would use its one-time code twice.
 */
export function shownTheme(wanted: ThemeMode, current: ThemeMode, path: string, started: boolean): ThemeMode {
  // At app start nothing is shown yet: the page opens in the right theme straight away, without a remount.
  return started && path.startsWith('/auth') ? current : wanted;
}

/**
 * The page to come back to after a theme remount: the router's page (its address bar can still show the previous
 * one for a moment, founder's report of 18/12/2026: leaving the Google return re-opened `/auth/callback` without its
 * token, which said « Adresse confirmée »), with the bar's query only when the bar already shows that page. Never a
 * sign-in return (`/auth/…`): its one-time code cannot be used twice.
 */
export function themeReturnTo(path: string, bar?: { pathname: string; search: string }): string | null {
  if (path.startsWith('/auth')) return null;
  return bar && bar.pathname === path ? path + bar.search : path;
}

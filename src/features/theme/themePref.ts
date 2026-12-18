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
export function shownTheme(wanted: ThemeMode, current: ThemeMode, path: string): ThemeMode {
  return path.startsWith('/auth') ? current : wanted;
}

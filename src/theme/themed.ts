import { StyleSheet } from 'react-native';

import { applyThemeTokens, type ThemeMode } from './tokens';

type Styles = Parameters<typeof StyleSheet.create>[0];
type Sheet = { sheet: Record<string, unknown>; make: () => Styles };
const sheets: Sheet[] = [];
let current: ThemeMode = 'light';

/**
 * `StyleSheet.create` for styles that use theme colours (night mode, 18/12/2026): the styles are made again from
 * `make` when the theme changes, into the same object, so `styles.card` always carries the colours in use.
 */
export function themedStyles<S extends Styles>(make: () => S & Styles): Readonly<S> {
  const sheet = StyleSheet.create(make());
  sheets.push({ sheet: sheet as Record<string, unknown>, make });
  return sheet;
}

/** Day or night now. */
export const themeMode = (): ThemeMode => current;

/**
 * Switches every colour, gradient and themed style sheet to `mode`. Returns false when it already was. The screens
 * read the new values when they render again (the root remounts them: `ThemeRoot`).
 */
export function applyTheme(mode: ThemeMode): boolean {
  if (mode === current) return false;
  current = mode;
  applyThemeTokens(mode);
  for (const { sheet, make } of sheets) {
    const fresh = StyleSheet.create(make()) as Record<string, unknown>;
    // New objects for every key (react-native-web caches the compiled CSS by object).
    for (const key of Object.keys(fresh)) sheet[key] = fresh[key];
  }
  return true;
}

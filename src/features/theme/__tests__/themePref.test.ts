import { effectiveTheme, isThemePref, shownTheme } from '../themePref';

describe('night mode choice', () => {
  it('follows the phone in automatic mode', () => {
    expect(effectiveTheme('auto', 'dark')).toBe('dark');
    expect(effectiveTheme('auto', 'light')).toBe('light');
    expect(effectiveTheme(undefined, 'dark')).toBe('dark');
    expect(effectiveTheme('auto', null)).toBe('light');
  });
  it('keeps a fixed choice whatever the phone says', () => {
    expect(effectiveTheme('light', 'dark')).toBe('light');
    expect(effectiveTheme('dark', 'light')).toBe('dark');
  });
  it('accepts only the three choices', () => {
    expect(isThemePref('dark')).toBe(true);
    expect(isThemePref('night')).toBe(false);
    expect(isThemePref(null)).toBe(false);
  });
  it('never switches during a sign-in return', () => {
    expect(shownTheme('dark', 'light', '/auth/callback')).toBe('light');
    expect(shownTheme('dark', 'light', '/profile')).toBe('dark');
  });
});

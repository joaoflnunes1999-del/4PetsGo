import { effectiveTheme, isThemePref, shownTheme, themeReturnTo } from '../themePref';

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
    expect(shownTheme('dark', 'light', '/auth/callback', true)).toBe('light');
    expect(shownTheme('dark', 'light', '/auth/callback', false)).toBe('dark');
    expect(shownTheme('dark', 'light', '/profile', true)).toBe('dark');
  });
});

describe('themeReturnTo', () => {
  it('comes back to the router page, never to a sign-in return', () => {
    // Leaving the Google return: the router is on "/", the address bar still on the callback.
    expect(themeReturnTo('/', { pathname: '/auth/callback', search: '' })).toBe('/');
    expect(themeReturnTo('/auth/callback', { pathname: '/auth/callback', search: '?code=1' })).toBeNull();
    expect(themeReturnTo('/settings', { pathname: '/settings', search: '?x=1' })).toBe('/settings?x=1');
    expect(themeReturnTo('/settings')).toBe('/settings');
  });
});

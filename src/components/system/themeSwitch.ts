import { Platform } from 'react-native';

import { applyTheme, colors, themeMode, type ThemeMode } from '@/theme';

let styleTag: HTMLStyleElement | undefined;
let started = false;

/**
 * Motion rule 6 (night mode, 18/12/2026): while the theme changes, every CSS transition and animation of the web app
 * is switched off, so the hundreds of colour changes never animate all at once. Removed two frames later.
 */
function pauseTransitions() {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  if (!styleTag) {
    styleTag = document.createElement('style');
    styleTag.textContent = '.theme-switching *, .theme-switching *::before, .theme-switching *::after { transition: none !important; animation: none !important; }';
    document.head.appendChild(styleTag);
  }
  const root = document.documentElement;
  root.classList.add('theme-switching');
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-switching')));
}

/** The page itself (web): its scroll bars and form controls, its ground behind the app and the browser's bar colour. */
function paintPage(mode: ThemeMode) {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  document.documentElement.style.colorScheme = mode;
  // Night of the web beta's Liquid Glass UI components (Tailwind `dark:`, its controls' theme).
  document.documentElement.classList.toggle('dark', mode === 'dark');
  document.body.style.backgroundColor = colors.background;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', colors.background);
}

/**
 * Puts `mode` in place before the screens render (called while the root renders, so the first frame already has the
 * right colours). Returns true when the screens already shown change theme: the root then remounts them under a new
 * key and comes back to the same page. The first call (app start) only sets the theme.
 */
/** True once the app has shown its first theme. */
export const themeStarted = () => started;

export function switchTheme(mode: ThemeMode): boolean {
  const first = !started;
  started = true;
  if (first) paintPage(mode);
  if (mode === themeMode()) return false;
  if (!first) pauseTransitions();
  applyTheme(mode);
  paintPage(mode);
  return !first;
}

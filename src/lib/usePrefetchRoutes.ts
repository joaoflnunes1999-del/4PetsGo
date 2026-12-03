import { useEffect } from 'react';

/**
 * UX law 9: on the web each screen's code is downloaded on its first opening; the screens a member is about to open
 * are fetched while they read this one, so the tap answers at once. Only the code: nothing is mounted, no effect runs.
 * (On the iPhone everything is already in the app.)
 */
const SCREENS = {
  role: () => import('@/app/onboarding/role'),
  owner: () => import('@/app/onboarding/owner'),
  sitter: () => import('@/app/onboarding/sitter'),
} as const;

export type PrefetchScreen = keyof typeof SCREENS;
const started = new Set<PrefetchScreen>();

export function usePrefetchRoutes(screens: PrefetchScreen[], enabled = true) {
  const key = screens.join('|');
  useEffect(() => {
    if (!enabled || !key) return;
    const t = setTimeout(() => {
      for (const name of key.split('|') as PrefetchScreen[]) {
        if (started.has(name)) continue;
        started.add(name);
        // A head start only: if it fails, the tap loads the screen as before.
        SCREENS[name]().catch(() => started.delete(name));
      }
    }, 700);
    return () => clearTimeout(t);
  }, [key, enabled]);
}

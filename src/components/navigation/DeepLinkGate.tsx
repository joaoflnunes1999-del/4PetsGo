import { router, usePathname, type Href } from 'expo-router';
import { useEffect } from 'react';

import { isPublicPath, safeReturnTo } from '@/features/navigation/deepLink';
import { ADMIN_ROUTE } from '@/lib/admin';
import { useDraftStore } from '@/store/drafts';
import { useAppStore } from '@/store/useAppStore';

const KEY = 'nav:returnTo';

/**
 * A member page opened without an account on this device (a shared link, an e-mail, a notification): the page is
 * remembered and the sign-in opens; once signed in, `takeReturnTo` leads there (UX review, rule 15).
 */
export function DeepLinkGate() {
  const path = usePathname();
  const role = useAppStore((s) => s.role);
  const pending = useAppStore((s) => s.authPending);
  useEffect(() => {
    if (role || pending || isPublicPath(path, ADMIN_ROUTE)) return;
    const back = safeReturnTo(path, ADMIN_ROUTE);
    if (back) useDraftStore.getState().put(KEY, back);
    router.replace('/welcome?signin=1' as Href);
  }, [path, role, pending]);
  return null;
}

/** The page to open after signing in, if a link was waiting (read once). */
export function takeReturnTo(): string | undefined {
  const v = useDraftStore.getState().drafts[KEY];
  if (v !== undefined) useDraftStore.getState().drop(KEY);
  return safeReturnTo(typeof v === 'string' ? v : undefined, ADMIN_ROUTE);
}

import { router, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { takeReturnTo } from '@/components/navigation/DeepLinkGate';
import { ADMIN_ROUTE } from '@/lib/admin';
import { isSupabaseConfigured } from '@/lib/supabase';
import { isAdminSession, syncAccount } from '@/store/accountSync';
import { useAppStore } from '@/store/useAppStore';

/**
 * The sign-up pages (« Créer un compte », « Devenir Pet Sitter ») are linked from the 4petsgo.com website. A visitor
 * who is already signed in with an account that HAS a profile (founder's report of 06/12/2026: a Google account
 * with a Pet Sitter profile landed on « Votre compte … est bien créé ») goes straight to their tabs. Only a session
 * without any 4PetsGo profile stays on the page to finish it. `checked` tells the page the server answered.
 */
export function useMemberRedirect(signedIn: boolean): { checked: boolean } {
  const [checked, setChecked] = useState(!isSupabaseConfigured);
  const started = useRef(false);
  useEffect(() => {
    if (!isSupabaseConfigured || !signedIn || started.current) return;
    started.current = true;
    let alive = true;
    (async () => {
      if (await isAdminSession()) {
        if (alive) router.replace(ADMIN_ROUTE as Href);
        return;
      }
      await syncAccount();
      if (!alive) return;
      if (useAppStore.getState().role) router.replace((takeReturnTo() ?? '/') as Href);
      else setChecked(true);
    })();
    return () => {
      alive = false;
    };
  }, [signedIn]);
  return { checked };
}

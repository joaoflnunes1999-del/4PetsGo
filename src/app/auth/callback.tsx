import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { AuthFrame } from '@/components/auth/AuthFrame';
import { Button, Text } from '@/components/ui';
import { exchangeAuthCode } from '@/lib/supabase';
import { syncAccount } from '@/store/accountSync';
import { useAppStore } from '@/store/useAppStore';
import { colors } from '@/theme';

/**
 * Where the confirmation e-mail and Google sign-in come back (fourpetsgo://auth/callback, or /auth/callback on the
 * web). The one-time code becomes a session; the member then carries on where the sign-up left off.
 */
export default function AuthCallback() {
  const { code, error_description: providerError } = useLocalSearchParams<{ code?: string; error_description?: string }>();
  const [exchangeError, setExchangeError] = useState<string>();
  const failed = providerError ?? (!code ? 'Lien incomplet.' : exchangeError);

  useEffect(() => {
    if (!code || providerError) return;
    let alive = true;
    exchangeAuthCode(code).then(async (e) => {
      if (!alive) return;
      if (e) {
        setExchangeError(e);
        return;
      }
      const pending = useAppStore.getState().authPending;
      // Sends the profile made at sign-up, or loads the account already on the server.
      await syncAccount();
      if (!alive) return;
      useAppStore.getState().setAuthPending(undefined);
      router.replace((pending?.next && useAppStore.getState().role ? pending.next : '/') as Href);
    });
    return () => {
      alive = false;
    };
  }, [code, providerError]);

  if (!failed) {
    return (
      <AuthFrame icon="check-circle" title="Connexion en cours…">
        <ActivityIndicator color={colors.primary} />
      </AuthFrame>
    );
  }
  // Opened on another device (or twice): the address is confirmed anyway, the member just signs in.
  return (
    <AuthFrame icon="check-circle" title="Adresse confirmée" testID="auth-callback">
      <Text variant="body" align="center">
        Si vous venez de confirmer votre adresse, c’est fait. Connectez-vous avec votre e-mail et votre mot de passe.
      </Text>
      <Button label="Se connecter" onPress={() => router.replace('/welcome?signin=1')} testID="auth-callback-signin" />
    </AuthFrame>
  );
}

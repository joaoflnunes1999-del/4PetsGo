import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Text } from '@/components/ui';
import { isSupabaseConfigured, signInWithGoogle, useAuthProviders } from '@/lib/supabase';
import { rememberSignupForm, syncAccount, type SignupForm } from '@/store/accountSync';
import { useAppStore } from '@/store/useAppStore';
import { spacing } from '@/theme';

/**
 * « Continuer avec Google » at the top of a sign-up form (founder's request of 12/12/2026): first name, last name,
 * e-mail and photo come from Google, the member comes back to this same form (what was typed stays) and only
 * fills in the rest. Shown only when Google is switched on in the Supabase project and nobody is signed in.
 */
export function GoogleSignupButton({ form, testID }: { form: SignupForm; testID?: string }) {
  const providers = useAuthProviders();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  if (!isSupabaseConfigured || !providers.google) return null;
  const go = async () => {
    setBusy(true);
    setError(undefined);
    rememberSignupForm(form);
    const e = await signInWithGoogle();
    // On the web the page leaves for Google and comes back to /auth/callback, which opens this form again.
    if (e === 'redirecting') return;
    setBusy(false);
    rememberSignupForm(undefined);
    if (e === 'cancelled') return;
    if (e) return setError(e);
    // iPhone: the session is open here; an account that already has a profile goes to its tabs, otherwise the
    // form fills itself from Google.
    await syncAccount();
    if (useAppStore.getState().role) router.replace('/' as Href);
  };
  return (
    <View style={styles.wrap}>
      <Button label="Continuer avec Google" icon="mci:google" variant="secondary" loading={busy} onPress={go} testID={testID} />
      {error ? (
        <Text variant="caption" color="danger">
          {error}
        </Text>
      ) : null}
      <Text variant="caption" color="textMuted" align="center">
        ou remplissez le formulaire avec votre e-mail
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({ wrap: { gap: spacing.sm } });

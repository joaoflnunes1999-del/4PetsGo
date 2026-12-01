import { router } from 'expo-router';
import { useState } from 'react';

import { passwordFieldsError } from '@/components/auth/useSignIn';
import { AddressPicker, type PickedPlace } from '@/components/onboarding/AddressPicker';
import { OnboardingShell } from '@/components/onboarding/OnboardingShell';
import { Button, Icon, Input, Tappable, Text } from '@/components/ui';
import { isSupabaseConfigured, isValidEmail, signUpWithPassword, useSignedInEmail } from '@/lib/supabase';
import { useAppStore } from '@/store/useAppStore';

/**
 * Owner sign-up, step 2 of 3: first name, the account (e-mail + password, founder's decision of 01/12/2026) and
 * the address. With a Supabase project the account must be confirmed by e-mail before going on.
 */
export default function OwnerOnboarding() {
  const complete = useAppStore((s) => s.completeOwnerOnboarding);
  const [firstName, setFirstName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [place, setPlace] = useState<PickedPlace>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const pw = passwordFieldsError(password, confirm);
  const emailError = email.trim() && !isValidEmail(email) ? 'Adresse e-mail invalide' : undefined;
  // Already signed in with Google or Apple: the account exists, only the profile is missing.
  const signedIn = useSignedInEmail();
  const accountOk = signedIn !== undefined || (isValidEmail(email) && password.length > 0 && !pw.password && password === confirm);
  const valid = firstName.trim().length >= 2 && accountOk && !!place;

  const submit = async () => {
    if (!place) return;
    setBusy(true);
    setError(undefined);
    // The password goes to Supabase Auth only; it is never kept on the device.
    const authError = signedIn === undefined ? await signUpWithPassword(email, password) : undefined;
    setBusy(false);
    if (authError) {
      setError(authError);
      return;
    }
    complete({ firstName, cityId: place.cityId, location: place.location });
    if (isSupabaseConfigured && signedIn === undefined) {
      useAppStore.getState().setAuthPending({ email: email.trim().toLowerCase(), next: '/pet/new?onboarding=1' });
      router.replace('/auth/check-email');
    } else router.replace({ pathname: '/pet/new', params: { onboarding: '1' } });
  };

  return (
    <OnboardingShell
      step={2}
      steps={3}
      title="Faisons connaissance"
      subtitle="Votre adresse sert à trouver des Pet Sitters près de chez vous. Elle n’est jamais affichée publiquement."
      footer={
        <>
          {error ? (
            <Text variant="caption" color="danger" align="center" testID="owner-error">
              {error}
            </Text>
          ) : null}
          <Button testID="owner-continue" label="Créer mon compte" disabled={!valid} loading={busy} onPress={submit} />
        </>
      }>
      <Input label="Prénom" value={firstName} onChangeText={setFirstName} placeholder="Ex. Julie" autoCapitalize="words" testID="owner-firstname" />
      {signedIn !== undefined ? (
        <Text variant="callout" color="textMuted" testID="owner-signed-in">
          {signedIn ? `Connecté avec ${signedIn}` : 'Vous êtes connecté.'}
        </Text>
      ) : (
        <>
        <Input
          label="E-mail"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          placeholder="votre.email@exemple.com"
          error={emailError}
          testID="owner-email"
        />
        <Input
          label="Mot de passe"
          value={password}
          onChangeText={setPassword}
          secureTextEntry={!show}
          autoCapitalize="none"
          autoComplete="new-password"
          placeholder="Votre mot de passe"
          error={pw.password}
          helper="Au moins 8 caractères, dont une lettre et un chiffre"
          trailing={
            <Tappable accessibilityRole="button" accessibilityLabel={show ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} onPress={() => setShow(!show)}>
              <Icon name={show ? 'eye-off' : 'eye'} size={20} color="textMuted" />
            </Tappable>
          }
          testID="owner-password"
        />
        <Input
          label="Confirmation du mot de passe"
          value={confirm}
          onChangeText={setConfirm}
          secureTextEntry={!show}
          autoCapitalize="none"
          autoComplete="new-password"
          placeholder="Confirmer votre mot de passe"
          error={pw.confirm}
          testID="owner-password-confirm"
        />
        </>
      )}
      <Text variant="title">Votre adresse</Text>
      <AddressPicker value={place} onChange={setPlace} />
    </OnboardingShell>
  );
}

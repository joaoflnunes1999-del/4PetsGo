import { Image } from 'expo-image';
import { router } from 'expo-router';
import { saveSignupNow } from '@/store/accountSync';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { dropDrafts, useDraft } from '@/store/drafts';

import { passwordFieldsError } from '@/components/auth/useSignIn';
import { AddressPicker, type PickedPlace } from '@/components/onboarding/AddressPicker';
import { addressFromPlace } from '@/features/address/memberAddress';
import { OnboardingShell } from '@/components/onboarding/OnboardingShell';
import { GoogleSignupButton } from '@/components/onboarding/GoogleSignupButton';
import { AnimatedIcon, Button, Input, Tappable, Text } from '@/components/ui';
import { signedInLabel } from '@/features/account/socialProfile';
import { EmailTakenNotice } from '@/components/auth/EmailTakenNotice';
import { useMemberRedirect } from '@/components/onboarding/useMemberRedirect';
import { isSupabaseConfigured, isValidEmail, setAccountPassword, signUpWithPassword, useEmailTaken, useSignedInProfile } from '@/lib/supabase';
import { useAppStore } from '@/store/useAppStore';
import { Captcha } from '@/components/auth/Captcha';
import { colors, radius, shadow } from '@/theme';

/** One question per slide (founder's choice B of 17/12/2026), each with its pet in a bubble. */
const SLIDES = [
  { stage: 'Vous', title: 'Comment vous appelez-vous ?', subtitle: 'C’est le prénom que verront les Pet Sitters.', pet: require('@/assets/images/signup/name-tag.jpg') },
  { stage: 'Votre compte', title: 'Créez votre compte', subtitle: 'En un clic avec Google, ou avec votre e-mail.', pet: require('@/assets/images/signup/account.jpg') },
  { stage: 'Votre adresse', title: 'Où habitez-vous ?', subtitle: 'Pour trouver des Pet Sitters près de chez vous. Votre adresse n’est jamais affichée publiquement.', pet: require('@/assets/images/welcome/beagle.jpg') },
] as const;

/**
 * Owner sign-up in three slides with a progress bar (founder's choice B of 17/12/2026, replaces the single form):
 * first name, then the account (Google, or e-mail + password, founder's decision of 01/12/2026; no confirmation
 * field, the eye shows the password), then the address. With a Supabase project the account must be confirmed by e-mail before going on.
 * Signed in with Google (founder's decision of 01/12/2026): first name and e-mail come from the Google account;
 * the member only chooses a password (to sign in with an e-mail too) and gives the address.
 */
export default function OwnerOnboarding() {
  const complete = useAppStore((s) => s.completeOwnerOnboarding);
  // Already signed in with Google or Apple: the account exists, only the profile is missing.
  const social = useSignedInProfile();
  // Already a member (site link opened while signed in): straight to the tabs (06/12/2026).
  useMemberRedirect(!!social);
  // The form is kept on the device until the account is made (UX review, rule 12); never the password.
  const [typedFirstName, setFirstName] = useDraft<string | undefined>('signup:owner:firstName', undefined);
  const firstName = typedFirstName ?? social?.firstName ?? '';
  const [typedEmail, setEmail] = useDraft('signup:owner:email', '');
  const email = social ? social.email : typedEmail;
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [place, setPlace] = useDraft<PickedPlace | undefined>('signup:owner:place', undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [slide, setSlide] = useState(0);
  const pw = passwordFieldsError(password, '');
  const emailError = !social && email.trim() && !isValidEmail(email) ? 'Adresse e-mail invalide' : undefined;
  // Signed in with an e-mail account that has no profile yet (form lost on another browser): the password exists.
  const askPassword = !social?.hasPassword;
  const passwordOk = !askPassword || (password.length > 0 && !pw.password);
  // An address that already has an account: say so while it is typed, and offer to sign in (04/12/2026).
  const emailTaken = useEmailTaken(email, !social);
  const accountOk = passwordOk && (!!social || (isValidEmail(email) && !emailTaken));
  const nameOk = firstName.trim().length >= 2;
  const valid = nameOk && accountOk && !!place;
  const canGoOn = [nameOk, accountOk, valid][slide];
  const current = SLIDES[slide];

  const submit = async () => {
    if (!place) return;
    setBusy(true);
    setError(undefined);
    // The password goes to Supabase Auth only; it is never kept on the device. With Google, it is added to the
    // existing account (the member can then also sign in with their e-mail).
    // The form travels with the new account (confirmed and signed in on another browser or phone: same profile).
    const owner = { firstName: firstName.trim(), cityId: place.cityId, location: place.location };
    const address = addressFromPlace(place);
    const pending = { v: 1 as const, role: 'owner' as const, owner, address };
    const authError = !social ? await signUpWithPassword(email, password, pending) : askPassword ? await setAccountPassword(password) : undefined;
    if (authError) {
      setBusy(false);
      setError(authError);
      return;
    }
    complete(owner);
    if (address) useAppStore.getState().setMyAddress(address);
    dropDrafts('signup:owner:');
    // Signed in with Google or Apple: the profile reaches the server before moving on (any browser finds it).
    if (social && !(await saveSignupNow(pending))) {
      setBusy(false);
      setError('Votre profil n’a pas pu être enregistré sur votre compte. Vérifiez votre connexion et réessayez.');
      return;
    }
    setBusy(false);
    if (isSupabaseConfigured && !social) {
      useAppStore.getState().setAuthPending({ email: email.trim().toLowerCase(), next: '/pet/new?onboarding=1' });
      router.replace('/auth/check-email');
    } else router.replace({ pathname: '/pet/new', params: { onboarding: '1' } });
  };

  return (
    <OnboardingShell
      key={slide}
      step={slide + 1}
      steps={SLIDES.length}
      stage={current.stage}
      title={current.title}
      subtitle={current.subtitle}
      onBack={slide > 0 ? () => setSlide(slide - 1) : undefined}
      hero={() => (
        <View style={styles.bubble}>
          <Image source={current.pet} style={styles.pet} contentFit="cover" accessibilityIgnoresInvertColors />
        </View>
      )}
      footer={
        <>
          {error ? (
            <Text variant="caption" color="danger" align="center" testID="owner-error">
              {error}
            </Text>
          ) : null}
          {slide < SLIDES.length - 1 ? (
            <Button testID="owner-next" label="Continuer" disabled={!canGoOn} onPress={() => setSlide(slide + 1)} />
          ) : (
            <>
              {/* Anti-bot check before the account is created (not for a Google account, already verified). */}
              {social ? null : <Captcha />}
              <Button testID="owner-continue" label="Créer mon compte" disabled={!valid} loading={busy} onPress={submit} />
            </>
          )}
        </>
      }>
      {slide === 0 ? (
        <Input label="Prénom" required value={firstName} onChangeText={setFirstName} placeholder="Ex. Julie" autoCapitalize="words" autoFocus testID="owner-firstname" />
      ) : null}
      {slide === 1 ? (
        <>
          {social ? (
            <Text variant="callout" color="textMuted" testID="owner-signed-in">
              {signedInLabel(social)}
            </Text>
          ) : (
            <GoogleSignupButton form="/onboarding/owner" testID="owner-google" />
          )}
          <Input
            label="E-mail"
            required
            value={email}
            onChangeText={setEmail}
            editable={!social}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            placeholder="votre.email@exemple.com"
            error={emailError}
            testID="owner-email"
          />
          {emailTaken ? <EmailTakenNotice testID="owner-email-taken" /> : null}
          {askPassword ? (
            <Input
              label="Mot de passe"
              required
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!show}
              autoCapitalize="none"
              autoComplete="new-password"
              placeholder="Votre mot de passe"
              error={pw.password}
              helper={social ? 'Pour vous connecter aussi avec votre e-mail. Au moins 8 caractères, dont une lettre et un chiffre' : 'Au moins 8 caractères, dont une lettre et un chiffre'}
              trailing={
                <Tappable accessibilityRole="button" accessibilityLabel={show ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} onPress={() => setShow(!show)}>
                  <AnimatedIcon name={show ? 'eye-off' : 'eye'} size={20} color="textMuted" />
                </Tappable>
              }
              testID="owner-password"
            />
          ) : null}
        </>
      ) : null}
      {slide === 2 ? <AddressPicker value={place} onChange={setPlace} /> : null}
    </OnboardingShell>
  );
}

const styles = StyleSheet.create({
  bubble: { width: 92, height: 92, borderRadius: radius.pill, borderWidth: 5, borderColor: colors.surface, overflow: 'hidden', backgroundColor: colors.surface, ...shadow.card },
  pet: { width: '100%', height: '100%' },
});

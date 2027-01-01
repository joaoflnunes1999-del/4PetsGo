import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { saveSignupNow } from '@/store/accountSync';
import { useState } from 'react';
import { View } from 'react-native';

import { dropDrafts, useDraft } from '@/store/drafts';

import { passwordFieldsError } from '@/components/auth/useSignIn';
import { AddressPicker, type PickedPlace } from '@/components/onboarding/AddressPicker';
import { addressFromPlace } from '@/features/address/memberAddress';
import { MissingHint } from '@/components/onboarding/MissingHint';
import { NameFields, useNameFields } from '@/components/onboarding/NameFields';
import { OnboardingShell } from '@/components/onboarding/OnboardingShell';
import { FIRST_MEMBER_STEP, OWNER_JOURNEY_STEPS } from '@/components/onboarding/ownerJourney';
import { GoogleSignupButton } from '@/components/onboarding/GoogleSignupButton';
import { ActionSheet, AnimatedIcon, Button, Icon, Input, RevealTarget, Tappable, Text } from '@/components/ui';
import { signedInLabel } from '@/features/account/socialProfile';
import { EmailTakenNotice } from '@/components/auth/EmailTakenNotice';
import { useMemberRedirect } from '@/components/onboarding/useMemberRedirect';
import { isSupabaseConfigured, isValidEmail, setAccountPassword, signUpWithPassword, useEmailTaken, useSignedInProfile } from '@/lib/supabase';
import { useAppStore } from '@/store/useAppStore';
import { Captcha } from '@/components/auth/Captcha';
import { colors, motion, radius, shadow, themedStyles } from '@/theme';

/** One question per slide (founder's choice B of 17/12/2026), each with its pet in a bubble. */
const SLIDES = [
  { stage: 'Vous', title: 'Comment vous appelez-vous ?', subtitle: 'Votre nom d’utilisateur est ce que verront les Pet Sitters.', pet: require('@/assets/images/signup/name-tag.jpg') },
  { stage: 'Votre compte', title: 'Créez votre compte', subtitle: 'Votre e-mail et un mot de passe pour vous connecter.', pet: require('@/assets/images/signup/account.jpg') },
  { stage: 'Votre adresse', title: 'Où habitez-vous ?', subtitle: 'Pour trouver des Pet Sitters près de chez vous. Votre adresse n’est jamais affichée publiquement.', pet: require('@/assets/images/signup/home.jpg') },
] as const;

/**
 * Owner sign-up in three slides with a progress bar (founder's choice B of 17/12/2026, replaces the single form):
 * first name, then the account (Google, or e-mail + password, founder's decision of 01/12/2026; no confirmation
 * field, the eye shows the password), then the address. With a Supabase project the account must be confirmed by e-mail before going on.
 * Signed in with Google (founder's decision of 01/12/2026): first name and e-mail come from the Google account;
 * the member only chooses a password (to sign in with an e-mail too) and gives the address.
 */
/** The slide where each field of `missing` is asked. */
const OWNER_FIELD_SLIDE: Record<string, number> = { civility: 0, firstname: 0, lastname: 0, handle: 0, email: 1, password: 1, address: 2 };

export default function OwnerOnboarding() {
  const complete = useAppStore((s) => s.completeOwnerOnboarding);
  // Already signed in with Google or Apple: the account exists, only the profile is missing.
  const social = useSignedInProfile();
  // Already a member (site link opened while signed in): straight to the tabs (06/12/2026).
  useMemberRedirect(!!social);
  // The form is kept on the device until the account is made (UX review, rule 12); never the password.
  // First slide, as the Pet Sitter's (founder's request of 17/12/2026): civility, first name, last name, username.
  const names = useNameFields('owner', social);
  const { firstName, lastName, handle } = names;
  const [typedEmail, setEmail] = useDraft('signup:owner:email', '');
  const email = social ? social.email : typedEmail;
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [place, setPlace] = useDraft<PickedPlace | undefined>('signup:owner:place', undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [slide, setSlide] = useState(0);
  // Optional profile photo (founder's request of 17/12/2026): once given, it replaces the pets in the bubble of
  // every slide. A Google photo counts too.
  const [pickedPhoto, setPickedPhoto] = useState<string>();
  const photoUri = pickedPhoto ?? social?.avatarUrl;
  const [photoOpen, setPhotoOpen] = useState(false);
  const pw = passwordFieldsError(password, '');
  const emailError = !social && email.trim() && !isValidEmail(email) ? 'Adresse e-mail invalide' : undefined;
  // Signed in with an e-mail account that has no profile yet (form lost on another browser): the password exists.
  const askPassword = !social?.hasPassword;
  const passwordOk = !askPassword || (password.length > 0 && !pw.password);
  // An address that already has an account: say so while it is typed, and offer to sign in (04/12/2026).
  const emailTaken = useEmailTaken(email, !social);
  const accountOk = passwordOk && (!!social || (isValidEmail(email) && !emailTaken));
  const nameOk = names.ok;
  const valid = nameOk && accountOk && !!place;
  const canGoOn = [nameOk, accountOk, valid][slide];
  // The first missing answer and its field, in the order of the slides (founder's request of 01/01/2027: the button
  // shows it when pressed).
  const missing: [string, string] | null = names.missing
    ? names.missing
    : emailTaken
      ? ['Un compte existe déjà avec cette adresse e-mail.', 'email']
      : !accountOk
        ? ['Indiquez votre e-mail et un mot de passe valide.', social || isValidEmail(email) ? 'password' : 'email']
        : !place
          ? ['Indiquez votre adresse ou votre position.', 'address']
          : null;
  const missingSlide = missing ? OWNER_FIELD_SLIDE[missing[1]] : SLIDES.length;
  const current = SLIDES[slide];

  const pickPhoto = async (source: 'camera' | 'library') => {
    setPhotoOpen(false);
    const perm = source === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const opts = { mediaTypes: ['images'] as ImagePicker.MediaType[], quality: 0.7, allowsEditing: true, aspect: [1, 1] as [number, number] };
    const res = source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (!res.canceled && res.assets?.length) setPickedPhoto(res.assets[0].uri);
  };

  const submit = async () => {
    if (!place) return;
    setBusy(true);
    setError(undefined);
    // The password goes to Supabase Auth only; it is never kept on the device. With Google, it is added to the
    // existing account (the member can then also sign in with their e-mail).
    // The form travels with the new account (confirmed and signed in on another browser or phone: same profile).
    const owner = { firstName: firstName.trim(), handle, cityId: place.cityId, location: place.location };
    // Last name and civility stay private (never shown to other members); an Owner has no birth date or phone.
    const personal = { lastName: lastName.trim(), email: email.trim().toLowerCase(), birthDate: '', phone: '', civility: names.civility };
    const address = addressFromPlace(place);
    const pending = { v: 1 as const, role: 'owner' as const, owner, personal, address };
    const authError = !social ? await signUpWithPassword(email, password, pending) : askPassword ? await setAccountPassword(password) : undefined;
    if (authError) {
      setBusy(false);
      setError(authError);
      return;
    }
    complete(owner, personal);
    if (pickedPhoto) await useAppStore.getState().updateOwner({ photoUri: pickedPhoto });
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
      step={slide + FIRST_MEMBER_STEP}
      steps={OWNER_JOURNEY_STEPS}
      stage={current.stage}
      title={current.title}
      subtitle={current.subtitle}
      onBack={slide > 0 ? () => setSlide(slide - 1) : undefined}
      hero={() => {
        const bubble = (
          <View style={styles.bubble}>
            <Image
              source={photoUri ? { uri: photoUri } : current.pet}
              style={styles.pet}
              contentFit="cover"
              transition={motion.imageFade}
              accessibilityIgnoresInvertColors
              testID={photoUri ? 'owner-bubble-photo' : 'owner-bubble-pet'}
            />
          </View>
        );
        // First slide: the bubble is where the photo is added.
        return slide === 0 ? (
          <Tappable accessibilityRole="button" accessibilityLabel={photoUri ? 'Changer la photo de profil' : 'Ajouter une photo de profil'} onPress={() => setPhotoOpen(true)} testID="owner-photo">
            {bubble}
            <View style={styles.badge}>
              <Icon name="camera" size={14} color="textInverse" />
            </View>
          </Tappable>
        ) : (
          bubble
        );
      }}
      footer={
        <>
          {error ? (
            <Text variant="caption" color="danger" align="center" testID="owner-error">
              {error}
            </Text>
          ) : null}
          {slide < SLIDES.length - 1 ? (
            <>
              {slide === 0 && names.missing ? <MissingHint text={names.missing[0]} target={names.missing[1]} testID="owner-missing" /> : null}
              <Button
                testID="owner-next"
                label="Continuer"
                missing={canGoOn ? null : missing}
                onMissing={missingSlide < slide ? () => setSlide(missingSlide) : undefined}
                onPress={() => setSlide(slide + 1)}
              />
            </>
          ) : (
            <>
              {/* Anti-bot check before the account is created (not for a Google account, already verified). */}
              {social ? null : <Captcha />}
              <Button
                testID="owner-continue"
                label="Créer mon compte"
                missing={valid ? null : missing}
                onMissing={missingSlide !== slide ? () => setSlide(missingSlide) : undefined}
                loading={busy}
                onPress={submit}
              />
            </>
          )}
        </>
      }>
      {slide === 0 ? (
        <>
          {social ? null : <GoogleSignupButton form="/onboarding/owner" testID="owner-google" />}
          <NameFields fields={names} />
          <Button
            label={photoUri ? 'Changer la photo de profil' : 'Ajouter une photo (facultatif)'}
            variant="ghost"
            size="sm"
            icon="camera"
            onPress={() => setPhotoOpen(true)}
            testID="owner-photo-add"
          />
        </>
      ) : null}
      {slide === 1 ? (
        <>
          {social ? (
            <Text variant="callout" color="textMuted" testID="owner-signed-in">
              {signedInLabel(social)}
            </Text>
          ) : null}
          <RevealTarget id="email">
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
          </RevealTarget>
          {emailTaken ? <EmailTakenNotice testID="owner-email-taken" /> : null}
          {askPassword ? (
            <RevealTarget id="password">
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
            </RevealTarget>
          ) : null}
        </>
      ) : null}
      {slide === 2 ? (
        <RevealTarget id="address">
          <AddressPicker value={place} onChange={setPlace} />
        </RevealTarget>
      ) : null}
      <ActionSheet
        visible={photoOpen}
        onClose={() => setPhotoOpen(false)}
        title="Photo de profil"
        actions={[
          { label: 'Prendre une photo', icon: 'camera', onPress: () => pickPhoto('camera') },
          { label: 'Choisir dans la photothèque', icon: 'image', onPress: () => pickPhoto('library'), testID: 'owner-photo-library' },
        ]}
      />
    </OnboardingShell>
  );
}

const styles = themedStyles(() => ({
  bubble: { width: 84, height: 84, borderRadius: radius.pill, borderWidth: 3, borderColor: colors.onboardingAccent, overflow: 'hidden', backgroundColor: colors.surface, ...shadow.card },
  pet: { width: '100%', height: '100%' },
  badge: {
    position: 'absolute',
    right: 0,
    bottom: 2,
    width: 30,
    height: 30,
    borderRadius: radius.pill,
    borderWidth: 3,
    borderColor: colors.surface,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));

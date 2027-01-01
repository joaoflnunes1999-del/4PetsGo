import * as ImagePicker from 'expo-image-picker';
import { saveSignupNow } from '@/store/accountSync';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';

import { dropDrafts, useDraft } from '@/store/drafts';
import { View } from 'react-native';

import { AddressNotice } from '@/components/address/AddressNotice';
import { AddressPicker, type PickedPlace } from '@/components/onboarding/AddressPicker';
import { addressFromPlace } from '@/features/address/memberAddress';
import { GoogleSignupButton } from '@/components/onboarding/GoogleSignupButton';
import { NameFields, useNameFields } from '@/components/onboarding/NameFields';
import { PhoneInput } from '@/components/onboarding/PhoneInput';
import { OnboardingShell } from '@/components/onboarding/OnboardingShell';
import { FIRST_MEMBER_STEP, SITTER_SIGNUP_STEPS } from '@/components/onboarding/ownerJourney';
import { ActionSheet, AnimatedIcon, Button, Card, Chip, Icon, Input, RequiredMark, RevealTarget, Stepper, Switch, Tappable, Text } from '@/components/ui';
import {
  ageOn,
  birthDateError,
  defaultDialIso,
  dialFor,
  formatBirthInput,
  parseBirthDate,
  passwordError,
  toE164,
} from '@/features/account/signup';
import { signedInLabel } from '@/features/account/socialProfile';
import { EmailTakenNotice } from '@/components/auth/EmailTakenNotice';
import { useMemberRedirect } from '@/components/onboarding/useMemberRedirect';
import { isSupabaseConfigured, isValidEmail, setAccountPassword, signUpWithPassword, useEmailTaken, useSignedInProfile } from '@/lib/supabase';
import { persistPhoto } from '@/store/photoStorage';
import type { HomeDetails, ServiceType, SitterProfile, SitterService, SizeCategory, Species } from '@/domain/types';
import { MIN_DAILY_PRICE } from '@/features/pricing/config';
import { DOG_SIZES, SPECIES, SPECIES_INFO } from '@/features/pets/species';
import { SERVICE_LABELS, SIZE_LABELS, currencyFor, formatMoney, parseMoneyInput } from '@/features/pricing/pricing';
import { getCity } from '@/features/sitters/cities';
import { useAppStore } from '@/store/useAppStore';
import { colors, motion, radius as radii, shadow, spacing, themedStyles } from '@/theme';
import { deviceCountry } from '@/lib/deviceRegion';
import { geoCountry } from '@/lib/geoCountry';
import { useLanguage } from '@/i18n';
import { Captcha } from '@/components/auth/Captcha';
import { CharterAccept } from '@/components/charter/Charter';
import { businessReady, type StatusDraft, StatusStep, useBusinessLookup } from '@/components/business/StatusStep';
import { businessCountryFor, businessKind, businessNumber } from '@/features/business/business';
import { CHARTER_VERSION } from '@/features/charter/charter';
import { MissingHint } from '@/components/onboarding/MissingHint';

const SERVICES: ServiceType[] = ['boarding', 'homeVisits', 'dogWalking'];
const RADII = [5, 10, 15, 20, 30];
/** The home while it is being described: housing and garden stay unchosen until the Pet Sitter picks them. */
type HomeDraft = Omit<HomeDetails, 'housing' | 'garden' | 'surfaceM2'> & Partial<Pick<HomeDetails, 'housing' | 'garden'>>;

const GARDEN: { value: HomeDetails['garden']; label: string }[] = [
  { value: 'none', label: 'Pas de jardin' },
  { value: 'fenced', label: 'Jardin clôturé' },
  { value: 'partlyFenced', label: 'Partiellement clôturé' },
  { value: 'open', label: 'Jardin ouvert' },
];

/**
 * One subject per slide with a progress bar, like the Owner's sign-up (founder's request of 17/12/2026, replaces
 * the single long form). The profile photo, once given, replaces these pictures in the bubble of every slide.
 */
const SLIDES = [
  { stage: 'Vous', title: 'Comment vous appelez-vous ?', subtitle: 'Votre nom d’utilisateur est ce que verront les propriétaires.', photo: require('@/assets/images/signup/sitter-woman.jpg') },
  { stage: 'Votre compte', title: 'Créez votre compte', subtitle: 'Votre e-mail et un mot de passe pour vous connecter.', photo: require('@/assets/images/signup/account.jpg') },
  { stage: 'Vos coordonnées', title: 'Vos coordonnées', subtitle: 'Il faut avoir au moins 18 ans pour être Pet Sitter.', photo: require('@/assets/images/signup/name-tag.jpg') },
  { stage: 'Votre statut', title: 'Particulier ou professionnel ?', subtitle: 'La loi demande aux propriétaires de savoir avec qui ils traitent.', photo: require('@/assets/images/signup/status.jpg') },
  { stage: 'Votre adresse', title: 'Où habitez-vous ?', subtitle: 'Les propriétaires voient seulement votre ville et une distance approximative.', photo: require('@/assets/images/signup/home.jpg') },
  { stage: 'Vos services', title: 'Que proposez-vous ?', subtitle: 'Garde chez vous, visites à domicile ou promenades.', photo: require('@/assets/images/signup/services.jpg') },
  { stage: 'Vos animaux', title: 'Quels animaux accueillez-vous ?', subtitle: 'Et votre tarif par jour pour chacun.', photo: require('@/assets/images/signup/animals.jpg') },
  { stage: 'Votre profil', title: 'Présentez-vous', subtitle: 'Ce que les propriétaires liront sur votre profil.', photo: require('@/assets/images/signup/charter.jpg') },
] as const;
/** The slide where each field of `missing` is asked. */
const FIELD_SLIDE: Record<string, number> = { civility: 0, firstname: 0, lastname: 0, handle: 0, email: 1, password: 1, birth: 2, phone: 2, status: 3, business: 3, statusAttest: 3, address: 4, services: 5, walk: 5, animals: 6, rates: 6, housing: 7, surface: 7, garden: 7, charter: 7 };

function ToggleRow({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={styles.toggle}>
      <Text variant="body" style={styles.flex}>
        {label}
      </Text>
      <Switch value={value} onValueChange={onChange} accessibilityLabel={label} />
    </View>
  );
}

export default function SitterOnboarding() {
  const complete = useAppStore((s) => s.completeSitterOnboarding);
  // Signed in with Google or Apple (founder's decision of 01/12/2026): first name, last name, e-mail and photo come
  // from that account; the Pet Sitter only adds a password, birth date, phone and the pet-sitting details.
  const social = useSignedInProfile();
  // Already a member (site link opened while signed in): straight to the tabs (06/12/2026).
  useMemberRedirect(!!social);
  // The form is kept on the device until the profile is published (UX review, rule 12); never the password.
  // First slide: civility, first name, last name and username (shared with the Owner sign-up).
  const names = useNameFields('sitter', social);
  const { firstName, lastName, handle } = names;
  const [typedEmail, setEmail] = useDraft('signup:sitter:email', '');
  const email = social ? social.email : typedEmail;
  const [birth, setBirth] = useDraft('signup:sitter:birth', '');
  const language = useLanguage();
  const [geo] = useState(geoCountry);
  // Chosen by hand, else from the address, the visitor's country, then the language (17/12/2026).
  const [pickedDial, setDialIso] = useDraft<string | undefined>('signup:sitter:dialPicked', undefined);
  const [phone, setPhone] = useDraft('signup:sitter:phone', '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [pickedPhoto, setPhotoUri] = useState<string>();
  const photoUri = pickedPhoto ?? social?.avatarUrl;
  const [photoOpen, setPhotoOpen] = useState(false);
  const [slide, setSlide] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string>();
  const [place, setPlace] = useDraft<PickedPlace | undefined>('signup:sitter:place', undefined);
  const cityId = place?.cityId;
  const [bio, setBio] = useDraft('signup:sitter:bio', '');
  // Charte du Pet Sitter (29/12/2026): ticked on the last slide, sent as the version shown.
  const [charter, setCharter] = useDraft('signup:sitter:charter', false);
  // Votre statut (29/12/2026): particulier or professionnel with a SIRET / IDE looked up in the register.
  const [statusDraft, setStatusDraft] = useDraft<StatusDraft>('signup:sitter:status', { country: businessCountryFor(geo), number: '', attest: false });
  const pro = statusDraft.status === 'professional';
  const lookup = useBusinessLookup(statusDraft.country, statusDraft.number, pro);
  const businessOk = !pro || businessReady(statusDraft, lookup);
  const statusValid = !!statusDraft.status && businessOk && statusDraft.attest;
  const [experience, setExperience] = useDraft('signup:sitter:experience', 1);
  const [services, setServices] = useDraft<ServiceType[]>('signup:sitter:services', []);
  const [species, setSpecies] = useDraft<Species[]>('signup:sitter:species', [...SPECIES]);
  const [dogSizes, setDogSizes] = useDraft<SizeCategory[]>('signup:sitter:dogSizes', ['dogSmall', 'dogMedium']);
  const [rates, setRates] = useDraft<Partial<Record<SizeCategory, string>>>('signup:sitter:rates', {});
  const [walkPrice, setWalkPrice] = useDraft('signup:sitter:walkPrice', '');
  const [radius, setRadius] = useDraft('signup:sitter:radius', 10);
  // Nothing is chosen for the member (founder's request of 01/01/2027): the home is described by the Pet Sitter only.
  const [home, setHome] = useDraft<HomeDraft>('signup:sitter:homeDetails', { balcony: false, children: false, canSeparate: false });
  const [surface, setSurface] = useDraft('signup:sitter:surfaceM2', '');
  const surfaceM2 = Number(surface);
  const homeReady = !!home.housing && !!home.garden && Number.isInteger(surfaceM2) && surfaceM2 > 0;

  // Before a city is picked, the device's region (system settings) decides the country and currency.
  const country = cityId ? getCity(cityId).country : deviceCountry();
  const currency = currencyFor(country);
  const sizes: SizeCategory[] = useMemo(
    // Every animal but a dog is priced like a cat (founder's decision of 11/12/2026): one « cat » rate for them all.
    () => [...(species.some((sp) => sp !== 'dog') ? (['cat'] as const) : []), ...(species.includes('dog') ? dogSizes : [])],
    [species, dogSizes],
  );
  const daily = services.includes('boarding') || services.includes('homeVisits');
  // The « cat » rate covers every animal but dogs: named after the one chosen, or « Chats et autres animaux ».
  const small = species.filter((sp) => sp !== 'dog');
  const smallLabel = small.length === 1 ? SPECIES_INFO[small[0]].name : 'Chats et autres animaux';
  const walking = services.includes('dogWalking');

  const rateErrors: Partial<Record<SizeCategory, string>> = {};
  if (daily) {
    for (const s of sizes) {
      const raw = rates[s];
      if (!raw) continue;
      const c = parseMoneyInput(raw);
      if (Number.isNaN(c)) rateErrors[s] = 'Montant invalide';
      else if (c < MIN_DAILY_PRICE[country][s]) rateErrors[s] = `Minimum ${formatMoney(MIN_DAILY_PRICE[country][s], currency)}`;
    }
  }
  const walkCents = parseMoneyInput(walkPrice);
  const birthIso = parseBirthDate(birth);
  const birthError = birthDateError(birth);
  const age = birthIso ? ageOn(birthIso) : 0;
  const dialIso = pickedDial ?? defaultDialIso({ addressCountry: place?.address?.country ?? (cityId ? getCity(cityId).country : undefined), geoCountry: geo, language });
  const dial = dialFor(dialIso);
  const phoneE164 = toE164(dial, phone);
  const pwError = passwordError(password);
  const emailError = !social && email.trim() && !isValidEmail(email) ? 'Adresse e-mail invalide' : undefined;
  // Signed in with an e-mail account that has no profile yet (form lost on another browser): the password exists.
  const askPassword = !social?.hasPassword;
  // An address that already has an account: say so while it is typed, and offer to sign in (04/12/2026).
  const emailTaken = useEmailTaken(email, !social);
  const accountValid = (!!social || (isValidEmail(email) && !emailTaken)) && (!askPassword || (!!password && !pwError));
  const personalValid =
    names.ok && accountValid && !!birthIso && !birthError && !!phoneE164;
  const valid =
    personalValid &&
    statusValid &&
    !!cityId &&
    services.length > 0 &&
    sizes.length > 0 &&
    (!walking || species.includes('dog')) &&
    Object.keys(rateErrors).length === 0 &&
    (!walking || (Number.isFinite(walkCents) && walkCents > 0)) &&
    (!services.includes('boarding') || homeReady) &&
    charter;

  // What still blocks "Publier mon profil", in the order of the form: shown above the button (never a silent grey
  // button, founder's bug report of 01/12/2026 with the walk price).
  const missing: [string, string] | undefined = !valid
    ? names.missing
      ? names.missing
          : emailTaken
            ? ['Un compte existe déjà avec cette adresse e-mail.', 'email']
            : !accountValid
            ? ['Indiquez votre e-mail et un mot de passe valide.', social || isValidEmail(email) ? 'password' : 'email']
            : !birthIso || birthError
              ? ['Indiquez votre date de naissance (18 ans minimum).', 'birth']
              : !phoneE164
                ? ['Indiquez votre téléphone principal.', 'phone']
                : !statusDraft.status
                  ? ['Choisissez votre statut : particulier ou professionnel.', 'status']
                  : !businessOk
                  ? [
                      !businessKind(statusDraft.country) || statusDraft.noVat
                        ? 'Sans numéro de TVA, inscrivez-vous comme particulier.'
                        : lookup === 'checking'
                          ? 'Recherche de votre entreprise dans le registre officiel…'
                          : 'Indiquez le numéro d’une entreprise active.',
                      'business',
                    ]
                  : !statusDraft.attest
                  ? ['Cochez l’attestation de votre statut.', 'statusAttest']
                  : !cityId
                  ? ['Indiquez votre adresse ou votre position.', 'address']
                  : !services.length
                    ? ['Choisissez au moins un service.', 'services']
                    : !sizes.length
                      ? ['Choisissez les animaux que vous acceptez.', 'animals']
                      : walking && !species.includes('dog')
                        ? ['La promenade concerne les chiens : acceptez les chiens ou retirez la promenade.', 'animals']
                        : Object.keys(rateErrors).length
                          ? ['Corrigez vos tarifs par jour (minimum 4PetsGo).', 'rates']
                          : walking && !(Number.isFinite(walkCents) && walkCents > 0)
                            ? ['Indiquez le prix d’une promenade.', 'walk']
                            : services.includes('boarding') && !home.housing
                              ? ['Choisissez appartement ou maison.', 'housing']
                            : services.includes('boarding') && !(Number.isInteger(surfaceM2) && surfaceM2 > 0)
                              ? ['Indiquez la surface de votre logement.', 'surface']
                            : services.includes('boarding') && !home.garden
                              ? ['Choisissez votre jardin.', 'garden']
                            : ['Acceptez la Charte du Pet Sitter 4PetsGo.', 'charter']
    : undefined;

  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const pickPhoto = async (source: 'camera' | 'library') => {
    setPhotoOpen(false);
    const perm = source === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const opts = {
      mediaTypes: ['images'] as ImagePicker.MediaType[],
      quality: 0.7,
      allowsEditing: true,
      aspect: [1, 1] as [number, number],
    };
    const res = source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (!res.canceled && res.assets?.length) setPhotoUri(res.assets[0].uri);
  };

  const submit = async () => {
    if (!place) return;
    setSubmitting(true);
    setSubmitError(undefined);
    const dailyRates: Partial<Record<SizeCategory, number>> = {};
    for (const s of sizes) {
      const c = parseMoneyInput(rates[s] ?? '');
      dailyRates[s] = Number.isFinite(c) ? c : MIN_DAILY_PRICE[country][s];
    }
    const svc: SitterService[] = services.map((type) =>
      type === 'dogWalking' ? { type, walkPrice: walkCents, walkDurationsMin: [30, 60], maxDogs: 2 } : { type, dailyRates },
    );
    const city = getCity(place.cityId);
    // Public position rounded to about 1 km: the exact address is never shown (founder's rule).
    const profile: Omit<SitterProfile, 'handle'> & { handle: string } = {
      id: 'sitter-me',
      firstName: firstName.trim(),
      handle,
      age,
      avatarSeed: 1,
      cityId: city.id,
      town: place.address?.city,
      location: {
        lat: Math.round(place.location.lat * 100) / 100,
        lng: Math.round(place.location.lng * 100) / 100,
      },
      radiusKm: radius,
      bio: bio.trim(),
      experienceYears: experience,
      acceptedSpecies: species,
      acceptedSizes: sizes,
      services: svc,
      home: services.includes('boarding') && home.housing && home.garden ? { ...home, housing: home.housing, garden: home.garden, surfaceM2 } : undefined,
      certifications: [],
      pawPoints: 0,
      completedMissions: 0,
      reviewCount: 0,
      unavailableDates: [],
      charterVersion: CHARTER_VERSION,
      sitterStatus: statusDraft.status,
      business: pro ? { country: statusDraft.country, number: businessNumber(statusDraft.country, statusDraft.number) } : undefined,
      joinedAt: new Date().toISOString().slice(0, 10),
    };
    const personal = {
      lastName: lastName.trim(),
      civility: names.civility,
      email: email.trim().toLowerCase(),
      birthDate: birthIso!,
      phone: phoneE164!,
    };
    // The password goes to Supabase Auth only (once the project exists); it is never kept on the device. The form
    // travels with the new account, so confirming and signing in on another browser or phone keeps the profile.
    const address = addressFromPlace(place);
    const pending = { v: 1 as const, role: 'sitter' as const, sitter: profile, personal, address };
    const authError = !social ? await signUpWithPassword(email, password, pending) : askPassword ? await setAccountPassword(password) : undefined;
    if (authError) {
      setSubmitting(false);
      setSubmitError(authError);
      return;
    }
    profile.photoUri = photoUri ? await persistPhoto(photoUri, `sitter-${Date.now()}`) : undefined;
    complete(profile, personal);
    if (address) useAppStore.getState().setMyAddress(address);
    dropDrafts('signup:sitter:');
    // Signed in with Google or Apple: the profile reaches the server before moving on (any browser finds it).
    if (social && !(await saveSignupNow(pending))) {
      setSubmitting(false);
      setSubmitError('Votre profil n’a pas pu être enregistré sur votre compte. Vérifiez votre connexion et réessayez.');
      return;
    }
    setSubmitting(false);
    if (isSupabaseConfigured && !social) {
      // The account stays locked until the address is confirmed (founder's decision, 01/12/2026).
      useAppStore.getState().setAuthPending({
        email: email.trim().toLowerCase(),
        next: '/onboarding/offer',
      });
      router.replace('/auth/check-email');
    } else router.replace('/onboarding/offer');
  };

  // The slide of each field (same keys as `missing`): « Continuer » waits for the slide's own fields.
  const missingSlide = missing ? FIELD_SLIDE[missing[1]] : SLIDES.length;
  const canGoOn = missingSlide > slide;
  const last = slide === SLIDES.length - 1;
  const current = SLIDES[slide];

  return (
    <OnboardingShell
      key={slide}
      step={slide + FIRST_MEMBER_STEP}
      steps={SITTER_SIGNUP_STEPS}
      stage={current.stage}
      title={current.title}
      subtitle={current.subtitle}
      onBack={slide > 0 ? () => setSlide(slide - 1) : undefined}
      hero={() => {
        const bubble = (
          <View style={styles.bubble}>
            <Image
              source={photoUri ? { uri: photoUri } : current.photo}
              style={styles.bubbleImage}
              contentFit="cover"
              transition={motion.imageFade}
              accessibilityIgnoresInvertColors
              testID={photoUri ? 'sitter-bubble-photo' : 'sitter-bubble-image'}
            />
          </View>
        );
        // First slide: the bubble is where the profile photo is added.
        return slide === 0 ? (
          <Tappable accessibilityRole="button" accessibilityLabel={photoUri ? 'Changer la photo de profil' : 'Ajouter une photo de profil'} onPress={() => setPhotoOpen(true)} testID="sitter-photo">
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
          {submitError ? (
            <Text variant="caption" color="danger" align="center">
              {submitError}
            </Text>
          ) : null}
          {missing && missingSlide === slide ? <MissingHint text={missing[0]} target={missing[1]} testID="sitter-missing" /> : null}
          {last ? (
            <>
              {/* Anti-bot check before the account is created (not for a Google account, already verified). */}
              {social ? null : <Captcha />}
              <Button
                label="Publier mon profil"
                disabled={submitting}
                missing={valid ? null : missing}
                onMissing={missingSlide !== slide ? () => setSlide(missingSlide) : undefined}
                loading={submitting}
                onPress={submit}
                testID="sitter-submit"
              />
            </>
          ) : (
            <Button
              label="Continuer"
              missing={canGoOn ? null : missing}
              onMissing={missingSlide < slide ? () => setSlide(missingSlide) : undefined}
              onPress={() => setSlide(slide + 1)}
              testID="sitter-next"
            />
          )}
        </>
      }>
      {slide === 0 ? (
        <>
          {social ? null : <GoogleSignupButton form="/onboarding/sitter" testID="sitter-google" />}
          <NameFields fields={names} />
          <Button
            label={photoUri ? 'Changer la photo de profil' : 'Ajouter une photo de profil'}
            variant="ghost"
            size="sm"
            icon="camera"
            onPress={() => setPhotoOpen(true)}
            testID="sitter-photo-add"
          />
        </>
      ) : null}
      {slide === 1 ? (
        <>
        {social ? (
          <Text variant="callout" color="textMuted" testID="sitter-signed-in">
            {signedInLabel(social)}
          </Text>
        ) : null}
        <RevealTarget id="email">
          <Input
            label="E-mail"
            required
            editable={!social}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            placeholder="votre.email@exemple.com"
            error={emailError}
            testID="sitter-email"
          />
          {emailTaken ? <EmailTakenNotice testID="sitter-email-taken" /> : null}
        </RevealTarget>
        {askPassword ? (
          <>
        <RevealTarget id="password">
          <Input
            label="Mot de passe"
            required
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoComplete="new-password"
            placeholder="Votre mot de passe"
            error={pwError}
            helper="Au moins 8 caractères, dont une lettre et un chiffre"
            trailing={
              <Tappable
                accessibilityRole="button"
                accessibilityLabel={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                onPress={() => setShowPassword(!showPassword)}>
                <AnimatedIcon name={showPassword ? 'eye-off' : 'eye'} size={20} color="textMuted" />
              </Tappable>
            }
            testID="sitter-password"
          />
        </RevealTarget>
          </>
        ) : null}
        </>
      ) : null}
      {slide === 2 ? (
        <>
        <RevealTarget id="birth">
          <Input
            label="Date de naissance"
            required
            value={birth}
            onChangeText={(t) => setBirth(formatBirthInput(t))}
            keyboardType="number-pad"
            placeholder="jj/mm/aaaa"
            maxLength={10}
            error={birthError}
            testID="sitter-birth"
          />
        </RevealTarget>
        <RevealTarget id="phone">
          <PhoneInput
            label="Téléphone principal"
            required
            dialIso={dialIso}
            onDialChange={setDialIso}
            value={phone}
            onChangeText={setPhone}
            testID="sitter-phone"
            dialTestID="sitter-dial"
          />
        </RevealTarget>
        </>
      ) : null}
      {slide === 3 ? <StatusStep draft={statusDraft} onChange={setStatusDraft} lookup={lookup} /> : null}
      {slide === 4 ? (
        <>
          <RevealTarget id="address">
            <AddressPicker value={place} onChange={setPlace} />
          </RevealTarget>
          <AddressNotice role="sitter" testID="signup-address-notice" />
        </>
      ) : null}
      {slide === 5 ? (
        <>
        <View style={styles.titleRow}>
          <Text variant="title">Services proposés</Text>
          <RequiredMark variant="title" />
        </View>
        <RevealTarget id="services">
          <View style={styles.chips}>
            {SERVICES.map((s) => (
              <Chip
                key={s}
                label={SERVICE_LABELS[s]}
                selected={services.includes(s)}
                onPress={() => setServices(toggle(services, s))}
                testID={`svc-${s}`}
              />
            ))}
          </View>
        </RevealTarget>
        {/* Right under the services: the walk price appears where the member just tapped. */}
        {walking ? (
          <RevealTarget id="walk">
            <Input
              label="Prix d’une promenade"
            required
              value={walkPrice}
              placeholder={currency === 'EUR' ? 'Ex. 15' : 'Ex. 20'}
              error={walkPrice && !(Number.isFinite(walkCents) && walkCents > 0) ? 'Montant invalide' : undefined}
              onChangeText={setWalkPrice}
              keyboardType="decimal-pad"
              suffix={currency === 'EUR' ? '€' : 'CHF'}
              helper={`Négociable. Les frais de déplacement (${country === 'CH' ? '0,45 CHF' : '0,37 €'}/km aller-retour) sont calculés automatiquement.`}
              testID="sitter-walk-price"
            />
          </RevealTarget>
        ) : null}

        {services.some((s) => s !== 'boarding') ? (
          <>
            <Text variant="title">Rayon de déplacement</Text>
            <View style={styles.chips}>
              {RADII.map((r) => (
                <Chip key={r} label={`${r} km`} selected={radius === r} onPress={() => setRadius(r)} />
              ))}
            </View>
          </>
        ) : null}

        </>
      ) : null}
      {slide === 6 ? (
        <>
        <View style={styles.titleRow}>
          <Text variant="title">Animaux acceptés</Text>
          <RequiredMark variant="title" />
        </View>
        <RevealTarget id="animals">
          <View style={styles.chips}>
            {SPECIES.map((sp) => (
              <Chip
                key={sp}
                label={SPECIES_INFO[sp].plural}
                icon={SPECIES_INFO[sp].icon}
                selected={species.includes(sp)}
                onPress={() => setSpecies(toggle(species, sp))}
                testID={`sitter-species-${sp}`}
              />
            ))}
          </View>
          {species.includes('dog') ? (
            <View style={styles.chips}>
              {DOG_SIZES.map((s) => (
                <Chip key={s} label={SIZE_LABELS[s]} selected={dogSizes.includes(s)} onPress={() => setDogSizes(toggle(dogSizes, s))} />
              ))}
            </View>
          ) : null}
        </RevealTarget>

        {daily && sizes.length ? (
          <RevealTarget id="rates">
            <Card style={styles.gap}>
              <Text variant="title">Tarif par jour et par animal</Text>
              <Text variant="caption" color="textMuted">
                Garde et visites. Laissez vide pour appliquer le prix minimum 4PetsGo.
              </Text>
              {sizes.map((s) => (
                <Input
                  key={s}
                  label={s === 'cat' ? smallLabel : SIZE_LABELS[s]}
                  value={rates[s] ?? ''}
                  onChangeText={(t) => setRates({ ...rates, [s]: t })}
                  keyboardType="decimal-pad"
                  placeholder={formatMoney(MIN_DAILY_PRICE[country][s], currency)}
                  suffix={currency === 'EUR' ? '€' : 'CHF'}
                  error={rateErrors[s]}
                  helper={`Minimum ${formatMoney(MIN_DAILY_PRICE[country][s], currency)}`}
                />
              ))}
            </Card>
          </RevealTarget>
        ) : null}

        </>
      ) : null}
      {slide === 7 ? (
        <>
        <Input
          label="Présentation"
          value={bio}
          onChangeText={setBio}
          multiline
          placeholder="Votre expérience, votre cadre de vie, ce qui vous rend unique…"
        />
        <Stepper label="Années d’expérience" value={experience} onChange={setExperience} min={0} max={40} />

        {services.includes('boarding') ? (
          <Card style={styles.gap}>
            <Text variant="title">My Home & Environment</Text>
            <RevealTarget id="housing">
              <View style={styles.chips}>
                <Chip label="Appartement" selected={home.housing === 'apartment'} onPress={() => setHome({ ...home, housing: 'apartment' })} testID="home-apartment" />
                <Chip label="Maison" selected={home.housing === 'house'} onPress={() => setHome({ ...home, housing: 'house' })} testID="home-house" />
              </View>
            </RevealTarget>
            <RevealTarget id="surface">
            <Input
              label="Surface"
              required
              value={surface}
              onChangeText={(t) => setSurface(t.replace(/\D/g, ''))}
              keyboardType="number-pad"
              placeholder="Ex. 50"
              maxLength={5}
              suffix="m²"
              testID="home-surface"
            />
            </RevealTarget>
            <RevealTarget id="garden">
              <View style={styles.chips}>
                {GARDEN.map((g) => (
                  <Chip key={g.value} label={g.label} selected={home.garden === g.value} onPress={() => setHome({ ...home, garden: g.value })} testID={`garden-${g.value}`} />
                ))}
              </View>
            </RevealTarget>
            <ToggleRow label="Balcon" value={home.balcony} onChange={(v) => setHome({ ...home, balcony: v })} />
            <ToggleRow label="Enfants au domicile" value={home.children} onChange={(v) => setHome({ ...home, children: v })} />
            <ToggleRow label="Possibilité de séparer les animaux" value={home.canSeparate} onChange={(v) => setHome({ ...home, canSeparate: v })} />
            <Input
              label="Animaux résidents"
              value={home.residentAnimals ?? ''}
              onChangeText={(t) => setHome({ ...home, residentAnimals: t })}
              placeholder="Espèce, race, âge, tempérament"
            />
          </Card>
        ) : null}
        <RevealTarget id="charter">
          <CharterAccept accepted={charter} onToggle={() => setCharter(!charter)} />
        </RevealTarget>
        </>
      ) : null}
      <ActionSheet
        visible={photoOpen}
        onClose={() => setPhotoOpen(false)}
        title="Photo de profil"
        actions={[
          {
            label: 'Prendre une photo',
            icon: 'camera',
            onPress: () => pickPhoto('camera'),
          },
          {
            label: 'Choisir dans la photothèque',
            icon: 'image',
            onPress: () => pickPhoto('library'),
            testID: 'sitter-photo-library',
          },
        ]}
      />
    </OnboardingShell>
  );
}

const styles = themedStyles(() => ({
  titleRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.xxs },
  bubble: { width: 84, height: 84, borderRadius: radii.pill, borderWidth: 3, borderColor: colors.onboardingAccent, overflow: 'hidden', backgroundColor: colors.surface, ...shadow.card },
  bubbleImage: { width: '100%', height: '100%' },
  badge: {
    position: 'absolute',
    right: 0,
    bottom: 2,
    width: 30,
    height: 30,
    borderRadius: radii.pill,
    borderWidth: 3,
    borderColor: colors.surface,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  gap: { gap: spacing.md },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
}));

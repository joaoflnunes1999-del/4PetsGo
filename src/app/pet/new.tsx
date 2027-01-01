import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { CareForm } from '@/components/care/CareForm';
import { useCareSigning } from '@/components/care/useCareSigning';
import { OnboardingShell } from '@/components/onboarding/OnboardingShell';
import { FIRST_PET_STEP, OWNER_JOURNEY_STEPS } from '@/components/onboarding/ownerJourney';
import { BreedImage } from '@/components/pets/BreedImage';
import { Button, Chip, Icon, Input, RequiredMark, RevealTarget, Screen, Sheet, Text, Tappable } from '@/components/ui';
import type { Sex, Species } from '@/domain/types';
import { GENERIC_BREED_ID, getBreed, searchBreeds } from '@/features/pets/breeds';
import { SPECIES, SPECIES_INFO } from '@/features/pets/species';
import { useT } from '@/i18n';
import { useAppStore } from '@/store/useAppStore';
import { colors, motion, radius, shadow, spacing, themedStyles } from '@/theme';

// One photo per kind, all in the app's palette (Canva AI, 31/12/2026, assets/images/species/CREDITS.md).
const SPECIES_PHOTO: Record<Species, number> = {
  dog: require('@/assets/images/species/dog.jpg'),
  cat: require('@/assets/images/species/cat.jpg'),
  rodent: require('@/assets/images/species/rodent.jpg'),
  bird: require('@/assets/images/species/bird.jpg'),
  fish: require('@/assets/images/species/fish.jpg'),
  reptile: require('@/assets/images/species/reptile.jpg'),
};
// Before the kind is chosen: a dog, a cat and a rabbit on a sofa (every slide has its bubble, like the Pet Sitter's).
const ALL_PETS_PHOTO = require('@/assets/images/signup/animals.jpg');

/**
 * One question per slide, like the Owner's sign-up (founder's request of 17/12/2026, replaces « Parlez-nous de
 * lui » with every field): its kind, its name and breed, its profile (age, sex, weight), then its care sheet.
 */
const STEPS = ['species', 'name', 'details', 'care'] as const;
type Step = (typeof STEPS)[number];
const STAGE: Record<Step, string> = { species: 'Son espèce', name: 'Son nom', details: 'Son profil', care: 'Ses soins' };

/**
 * During sign-up, the pet slides continue the Owner's journey (same progress bar, steps 4 to 7); from the Profile
 * tab they are regular screens, with the same questions.
 */
function Frame({
  onboarding,
  step,
  title,
  subtitle,
  hero,
  back = true,
  onBack,
  footer,
  children,
}: {
  onboarding: boolean;
  step: Step;
  title: string;
  subtitle?: string;
  hero?: ReactNode;
  back?: boolean;
  onBack?: () => void;
  footer?: ReactNode;
  children: ReactNode;
}) {
  if (onboarding) {
    return (
      <OnboardingShell
        key={step}
        step={FIRST_PET_STEP + STEPS.indexOf(step)}
        steps={OWNER_JOURNEY_STEPS}
        stage={STAGE[step]}
        title={title}
        subtitle={subtitle}
        hero={hero ? () => hero : undefined}
        onBack={onBack}
        footer={footer}>
        {children}
      </OnboardingShell>
    );
  }
  return (
    <Screen back={back} footer={footer}>
      {hero ? <View style={styles.center}>{hero}</View> : null}
      <Text variant="displayM">{title}</Text>
      {subtitle ? (
        <Text variant="callout" color="textMuted">
          {subtitle}
        </Text>
      ) : null}
      {children}
    </Screen>
  );
}

export default function NewPet() {
  const { onboarding } = useLocalSearchParams<{ onboarding?: string }>();
  const addPet = useAppStore((s) => s.addPet);
  const [step, setStep] = useState<Step>('species');
  const [species, setSpecies] = useState<Species>('dog');
  const [query, setQuery] = useState('');
  const [breedId, setBreedId] = useState<string>();
  const [name, setName] = useState('');
  const [breedOpen, setBreedOpen] = useState(false);
  // Only the age (founder's request, 04/12/2026): no birth date to look up.
  const [age, setAge] = useState('');
  const [sex, setSex] = useState<Sex>();
  const [weight, setWeight] = useState('');

  const breeds = useMemo(() => searchBreeds(species, query), [species, query]);
  const t = useT();
  const info = SPECIES_INFO[species];
  // Dogs and cats have breeds; the other animals a kind (« Cochon d'Inde », « Perruche »…).
  const kinds = info.breedLabel === 'Espèce';
  const weightKg = weight ? Number(weight.replace(',', '.')) : undefined;
  const ageYears = age ? Number(age.replace(',', '.')) : undefined;
  const errors = {
    weight: weight && (!Number.isFinite(weightKg) || weightKg! <= 0 || weightKg! > 120) ? 'Poids invalide' : undefined,
    age: age && (!Number.isFinite(ageYears) || ageYears! < 0 || ageYears! > 30) ? 'Âge invalide' : undefined,
  };
  // A dog's weight is mandatory (it drives the minimum price — never explained to owners, to avoid under-declaring).
  const weightMissing = species === 'dog' && !weight.trim();
  const nameOk = name.trim().length >= 1 && !!breedId;
  const valid = nameOk && !weightMissing && !errors.weight && !errors.age;
  // What blocks « Continuer », with its field (founder's request of 01/01/2027: the button shows it when pressed).
  const nameMissing: [string, string] | null = !name.trim() ? ['Indiquez son nom.', 'petName'] : !breedId ? [kinds ? 'Choisissez son espèce.' : 'Choisissez sa race.', 'petBreed'] : null;
  const detailsMissing: [string, string] | null = errors.age
    ? [errors.age, 'petAge']
    : weightMissing
      ? ['Indiquez son poids.', 'petWeight']
      : errors.weight
        ? [errors.weight, 'petWeight']
        : null;

  // Care sheet (09/12/2026): a mandatory step, signed; the pet is created at the first « Je signe ».
  const created = useRef<string | undefined>(undefined);
  const [createdId, setCreatedId] = useState<string>();
  const ensurePet = () => {
    if (created.current) return created.current;
    const id = addPet({
      name: name.trim(),
      species,
      breedId: breedId!,
      estimatedAgeYears: ageYears,
      sex,
      weightKg,
      personality: { traits: [] },
      routine: {},
      care: { medications: [] },
    });
    created.current = id;
    setCreatedId(id);
    return id;
  };
  const done = () => {
    const id = created.current;
    if (onboarding) {
      // Sign-up done: the Owner Club offer, then the home screen (founder's request of 31/12/2026). The stack still
      // holds the welcome and role screens: they are cleared so « Retour » never leads back to the role picker.
      if (router.canDismiss()) router.dismissAll();
      router.replace('/onboarding/offer');
    } else if (id) router.replace({ pathname: '/pet/[id]', params: { id, created: '1' } });
  };
  const care = useCareSigning(name.trim() || 'votre animal', undefined, ensurePet, done);

  // The pet in a bubble above each question: its breed once chosen, else its kind (same frame as the Owner's slides).
  const bubble = (
    <View style={styles.bubble}>
      {step === 'species' ? (
        <Image source={ALL_PETS_PHOTO} style={styles.bubblePhoto} contentFit="cover" transition={motion.imageFade} />
      ) : breedId ? (
        <BreedImage breedId={breedId} species={species} size={82} rounded={41} />
      ) : (
        <Image source={SPECIES_PHOTO[species]} style={styles.bubblePhoto} contentFit="cover" transition={motion.imageFade} />
      )}
    </View>
  );

  if (step === 'species') {
    return (
      <Frame
        onboarding={!!onboarding}
        step="species"
        title="Votre compagnon est…"
        subtitle="Chien, chat ou autre : la suite s’adapte à lui."
        hero={onboarding ? bubble : undefined}
        back={!onboarding}
        footer={
          onboarding ? (
            // Never a dead end after sign-up: the pet can be added later from the home screen.
            <Button label="Plus tard, aller à l’accueil" variant="ghost" onPress={() => router.replace('/pets')} testID="pet-skip" />
          ) : undefined
        }>
        <View style={styles.speciesRow}>
          {SPECIES.map((sp) => (
            <Tappable
              key={sp}
              testID={`species-${sp}`}
              accessibilityRole="button"
              accessibilityLabel={SPECIES_INFO[sp].one}
              onPress={() => {
                setSpecies(sp);
                setBreedId(undefined);
                setQuery('');
                setStep('name');
              }}
              style={({ pressed }) => [styles.speciesCard, pressed ? styles.pressed : null]}>
              {/* Happy real pets (same photos as the entry screen) rather than generic icons. */}
              <Image source={SPECIES_PHOTO[sp]} style={styles.speciesThumb} contentFit="cover" transition={motion.imageFade} />
              <Text variant="title" align="center">
                {SPECIES_INFO[sp].one}
              </Text>
            </Tappable>
          ))}
        </View>
      </Frame>
    );
  }

  if (step === 'care') {
    return (
      <Frame
        onboarding={!!onboarding}
        step="care"
        title={`Les soins de ${name.trim()}`}
        subtitle="Obligatoire. Le Pet Sitter suivra exactement ce que vous écrivez."
        hero={bubble}
        onBack={createdId ? undefined : () => setStep('details')}
        back={!createdId}
        footer={
          <>
            {care.missing.length ? (
              <Text variant="caption" color="textMuted" align="center" testID="care-missing">
                {care.missing[0][0]}
              </Text>
            ) : null}
            <Button label="Relire et signer" missing={care.missing[0] ?? null} onPress={care.review} testID="care-review" />
          </>
        }>
        <CareForm petName={name.trim()} form={care.form} onChange={care.setForm} files={care.files} onFilesChange={care.setFiles} />
        {care.sheet}
      </Frame>
    );
  }

  if (step === 'details') {
    return (
      <Frame
        onboarding={!!onboarding}
        step="details"
        title={`Parlez-nous de ${name.trim()}`}
        subtitle="Le Pet Sitter saura à qui il a affaire."
        hero={bubble}
        onBack={() => setStep('name')}
        footer={<Button label="Continuer" missing={detailsMissing} onPress={() => setStep('care')} testID="pet-create" />}>
        <RevealTarget id="petAge">
          <Input label="Âge" value={age} onChangeText={setAge} placeholder="Ex. 4" keyboardType="decimal-pad" suffix="ans" error={errors.age} testID="pet-age" />
        </RevealTarget>
        <Text variant="title">Sexe</Text>
        <View style={styles.chips}>
          <Chip label="Mâle" selected={sex === 'male'} onPress={() => setSex('male')} />
          <Chip label="Femelle" selected={sex === 'female'} onPress={() => setSex('female')} />
        </View>
        <RevealTarget id="petWeight">
        <Input
          label="Poids"
          required={species === 'dog'}
          value={weight}
          onChangeText={setWeight}
          keyboardType="decimal-pad"
          suffix="kg"
          error={errors.weight}
          testID="pet-weight"
        />
        </RevealTarget>
      </Frame>
    );
  }

  return (
    <Frame
      onboarding={!!onboarding}
      step="name"
      title="Comment s’appelle votre compagnon ?"
      subtitle="Son nom et sa race, pour bien le présenter aux Pet Sitters."
      hero={bubble}
      onBack={() => setStep('species')}
      footer={<Button label="Continuer" missing={nameMissing} onPress={() => setStep('details')} testID="pet-next" />}>
      {!onboarding ? (
        <Tappable accessibilityRole="button" onPress={() => setStep('species')} style={styles.backLink}>
          <Icon name="chevron-left" size={18} color="primary" />
          <Text variant="callout" color="primary">
            {SPECIES_INFO[species].name}
          </Text>
        </Tappable>
      ) : null}
      <RevealTarget id="petName">
        <Input label="Nom" required value={name} onChangeText={setName} placeholder="Ex. Pistache" autoCapitalize="words" testID="pet-name" />
      </RevealTarget>

      <RevealTarget id="petBreed">
      <View style={styles.field}>
        <View style={styles.labelRow}>
          <Text variant="label" color="textMuted">
            {info.breedLabel}
          </Text>
          <RequiredMark variant="label" />
        </View>
        <Tappable
          accessibilityRole="button"
          accessibilityLabel={kinds ? 'Choisir son espèce' : 'Choisir sa race'}
          onPress={() => setBreedOpen(true)}
          style={({ pressed }) => [styles.picker, pressed ? styles.pressed : null]}
          testID="pet-breed">
          {breedId ? (
            <Text variant="body" style={styles.flex}>
              {getBreed(breedId).name}
            </Text>
          ) : (
            <Text variant="body" color="textSubtle" style={styles.flex}>
              {kinds ? 'Choisir son espèce' : 'Choisir sa race'}
            </Text>
          )}
          <Icon name="chevron-down" size={20} color="textMuted" />
        </Tappable>
        {breedId ? (
          <Text variant="caption" color="textMuted" style={styles.fieldLabel}>
            Cette image sera sa photo de profil par défaut. Vous pourrez la remplacer à tout moment par une de vos photos.
          </Text>
        ) : null}
      </View>
      </RevealTarget>

      <Sheet visible={breedOpen} onClose={() => setBreedOpen(false)} title={kinds ? 'Quelle est son espèce ?' : 'Quelle est sa race ?'}>
        <Input value={query} onChangeText={setQuery} placeholder={kinds ? 'Rechercher une espèce' : 'Rechercher une race'} autoCorrect={false} testID="breed-search" />
        <View style={styles.list}>
          {breeds.map((b) => {
            const selected = b.id === breedId;
            return (
              <Tappable
                key={b.id}
                testID={`breed-${b.id}`}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={b.name}
                onPress={() => {
                  setBreedId(b.id);
                  setBreedOpen(false);
                }}
                style={[styles.breedRow, selected ? styles.breedSelected : null]}>
                <BreedImage breedId={b.id} species={species} size={44} rounded={22} />
                <Text variant="body" style={styles.flex}>
                  {b.name}
                </Text>
                {selected ? <Icon name="check" color="primary" /> : null}
              </Tappable>
            );
          })}
          {breeds.length === 0 ? (
            <Text variant="callout" color="textMuted">
              {t('Aucun résultat. Choisissez « {0} ».').replace('{0}', t(getBreed(GENERIC_BREED_ID[species]).name))}
            </Text>
          ) : null}
        </View>
      </Sheet>
    </Frame>
  );
}

const styles = themedStyles(() => ({
  bubble: { width: 84, height: 84, borderRadius: radius.pill, borderWidth: 3, borderColor: colors.goldLight, overflow: 'hidden', backgroundColor: colors.surface, ...shadow.card },
  bubblePhoto: { width: '100%', height: '100%' },
  labelRow: { flexDirection: 'row', alignItems: 'center', marginLeft: spacing.xxs },
  speciesThumb: { width: 88, height: 88, borderRadius: 44, borderWidth: 2, borderColor: colors.onboardingAccent },
  // Six animals: two per row, three rows (founder's decision of 11/12/2026).
  speciesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginTop: spacing.lg },
  speciesCard: {
    flexBasis: '45%',
    flexGrow: 1,
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.field,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pressed: { opacity: 0.85 },
  backLink: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs, paddingTop: spacing.md },
  list: { gap: spacing.xs },
  breedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.sm,
    borderRadius: radius.md,
  },
  breedSelected: { backgroundColor: colors.primarySoft },
  flex: { flex: 1, gap: spacing.xxs },
  center: { alignItems: 'center', paddingVertical: spacing.sm },
  field: { gap: spacing.xs },
  fieldLabel: { marginLeft: spacing.xxs },
  picker: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.fieldBorder,
    backgroundColor: colors.field,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
}));

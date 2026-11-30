import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { OnboardingShell } from '@/components/onboarding/OnboardingShell';
import { BreedImage } from '@/components/pets/BreedImage';
import { Button, Card, Chip, Icon, Input, Screen, SegmentedTabs, Text, Tappable } from '@/components/ui';
import type { Sex, Species } from '@/domain/types';
import { parseFrenchDate } from '@/features/pets/age';
import { getBreed, searchBreeds } from '@/features/pets/breeds';
import { useAppStore } from '@/store/useAppStore';
import { colors, motion, radius, spacing } from '@/theme';

const SPECIES_PHOTO = { dog: require('@/assets/images/welcome/beagle.jpg'), cat: require('@/assets/images/welcome/cat.jpg') } as const;

type Step = 'species' | 'breed' | 'details';

/**
 * During sign-up (step 3 of 3), the pet steps use the sign-up frame (sage ground, progress, white panel);
 * from the Profile tab they stay a regular screen.
 */
function Frame({
  onboarding,
  title,
  back = true,
  onBack,
  footer,
  children,
}: {
  onboarding: boolean;
  title?: string;
  back?: boolean;
  onBack?: () => void;
  footer?: ReactNode;
  children: ReactNode;
}) {
  if (onboarding) {
    return (
      <OnboardingShell step={3} steps={3} title={title ?? ''} onBack={onBack} footer={footer}>
        {children}
      </OnboardingShell>
    );
  }
  return (
    <Screen back={back} footer={footer}>
      {title ? <Text variant="displayM">{title}</Text> : null}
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
  const [ageMode, setAgeMode] = useState<'birth' | 'estimate'>('birth');
  const [birth, setBirth] = useState('');
  const [estimate, setEstimate] = useState('');
  const [sex, setSex] = useState<Sex>();
  const [weight, setWeight] = useState('');

  const breeds = useMemo(() => searchBreeds(species, query), [species, query]);
  const birthIso = birth ? parseFrenchDate(birth) : undefined;
  const weightKg = weight ? Number(weight.replace(',', '.')) : undefined;
  const estimateYears = estimate ? Number(estimate.replace(',', '.')) : undefined;
  const errors = {
    birth: birth && !birthIso ? 'Format JJ/MM/AAAA, date passée' : undefined,
    weight: weight && (!Number.isFinite(weightKg) || weightKg! <= 0 || weightKg! > 120) ? 'Poids invalide' : undefined,
    estimate: estimate && (!Number.isFinite(estimateYears) || estimateYears! < 0 || estimateYears! > 30) ? 'Âge invalide' : undefined,
  };
  // A dog's weight is mandatory (it drives the minimum price — never explained to owners, to avoid under-declaring).
  const weightMissing = species === 'dog' && !weight.trim();
  const valid = name.trim().length >= 1 && !!breedId && !weightMissing && !errors.birth && !errors.weight && !errors.estimate;

  const create = () => {
    const id = addPet({
      name: name.trim(),
      species,
      breedId: breedId!,
      birthDate: ageMode === 'birth' ? birthIso : undefined,
      estimatedAgeYears: ageMode === 'estimate' ? estimateYears : undefined,
      sex,
      weightKg,
      personality: { traits: [] },
      routine: {},
      care: { medications: [] },
    });
    if (onboarding) {
      // Sign-up: the stack still holds the welcome and role screens. Start over from the app (Profile tab)
      // so "Retour" and the tab bar lead to the owner's profile, not back to the role picker.
      if (router.canDismiss()) router.dismissAll();
      router.replace('/profile');
      router.push({ pathname: '/pet/[id]', params: { id, created: '1' } });
    } else router.replace({ pathname: '/pet/[id]', params: { id, created: '1' } });
  };

  if (step === 'species') {
    return (
      <Frame
        onboarding={!!onboarding}
        title="Votre compagnon est…"
        back={!onboarding}
        footer={
          onboarding ? (
            // Never a dead end after sign-up: the pet can be added later from the home screen.
            <Button label="Plus tard, aller à l’accueil" variant="ghost" onPress={() => router.replace('/pets')} testID="pet-skip" />
          ) : undefined
        }>
        <View style={styles.speciesRow}>
          {(['dog', 'cat'] as const).map((sp) => (
            <Tappable
              key={sp}
              testID={`species-${sp}`}
              accessibilityRole="button"
              accessibilityLabel={sp === 'dog' ? 'Un chien' : 'Un chat'}
              onPress={() => {
                setSpecies(sp);
                setBreedId(undefined);
                setQuery('');
                setStep('breed');
              }}
              style={({ pressed }) => [styles.speciesCard, pressed ? styles.pressed : null]}>
              {/* Happy real pets (same photos as the entry screen) rather than generic icons. */}
              <Image source={SPECIES_PHOTO[sp]} style={styles.speciesPhoto} contentFit="cover" transition={motion.imageFade} />
              <Text variant="displayS">{sp === 'dog' ? 'Un chien' : 'Un chat'}</Text>
            </Tappable>
          ))}
        </View>
      </Frame>
    );
  }

  if (step === 'breed') {
    return (
      <Frame
        onboarding={!!onboarding}
        title="Quelle est sa race ?"
        back={false}
        onBack={() => setStep('species')}
        footer={<Button label="Continuer" disabled={!breedId} onPress={() => setStep('details')} testID="breed-continue" />}>
        {!onboarding ? (
          <Tappable accessibilityRole="button" onPress={() => setStep('species')} style={styles.backLink}>
            <Icon name="chevron-left" size={18} color="primary" />
            <Text variant="callout" color="primary">
              {species === 'dog' ? 'Chien' : 'Chat'}
            </Text>
          </Tappable>
        ) : null}
        {breedId ? (
          <Card style={styles.preview}>
            <BreedImage breedId={breedId} species={species} size={96} rounded={48} />
            <View style={styles.flex}>
              <Text variant="bodyStrong">{getBreed(breedId).name}</Text>
              <Text variant="caption" color="textMuted">
                Cette image sera sa photo de profil par défaut. Vous pourrez la remplacer à tout moment par une de vos photos.
              </Text>
            </View>
          </Card>
        ) : null}
        <Input value={query} onChangeText={setQuery} placeholder="Rechercher une race" autoCorrect={false} testID="breed-search" />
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
                onPress={() => setBreedId(b.id)}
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
              Aucune race trouvée. Choisissez « {species === 'dog' ? 'Croisé / race inconnue' : 'Européen / race inconnue'} ».
            </Text>
          ) : null}
        </View>
      </Frame>
    );
  }

  return (
    <Frame
        onboarding={!!onboarding}
      title={onboarding ? 'Parlez-nous de lui' : undefined}
      onBack={() => setStep('breed')}
      footer={<Button label="Créer son profil" disabled={!valid} onPress={create} testID="pet-create" />}>
      {!onboarding ? (
        <Tappable accessibilityRole="button" onPress={() => setStep('breed')} style={styles.backLink}>
          <Icon name="chevron-left" size={18} color="primary" />
          <Text variant="callout" color="primary">
            {getBreed(breedId!).name}
          </Text>
        </Tappable>
      ) : null}
      <View style={styles.center}>
        <BreedImage breedId={breedId!} species={species} size={140} rounded={70} />
      </View>
      <Input label="Nom" value={name} onChangeText={setName} placeholder="Ex. Pistache" autoCapitalize="words" testID="pet-name" />
      <Text variant="title">Âge</Text>
      <SegmentedTabs
        options={[
          { value: 'birth', label: 'Date de naissance' },
          { value: 'estimate', label: 'Âge estimé' },
        ]}
        value={ageMode}
        onChange={setAgeMode}
      />
      {ageMode === 'birth' ? (
        <Input value={birth} onChangeText={setBirth} placeholder="JJ/MM/AAAA" keyboardType="numbers-and-punctuation" error={errors.birth} />
      ) : (
        <Input value={estimate} onChangeText={setEstimate} placeholder="Ex. 4" keyboardType="decimal-pad" suffix="ans" error={errors.estimate} />
      )}
      <Text variant="title">Sexe</Text>
      <View style={styles.chips}>
        <Chip label="Mâle" selected={sex === 'male'} onPress={() => setSex('male')} />
        <Chip label="Femelle" selected={sex === 'female'} onPress={() => setSex('female')} />
      </View>
      <Input
        label={species === 'dog' ? 'Poids (obligatoire)' : 'Poids'}
        value={weight}
        onChangeText={setWeight}
        keyboardType="decimal-pad"
        suffix="kg"
        error={errors.weight}
        testID="pet-weight"
      />
    </Frame>
  );
}

const styles = StyleSheet.create({
  speciesPhoto: { width: 120, height: 120, borderRadius: 60, borderWidth: 4, borderColor: colors.surface },
  speciesRow: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.lg },
  speciesCard: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xl,
    borderRadius: radius.lg,
    backgroundColor: colors.field,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pressed: { opacity: 0.85 },
  backLink: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs, paddingTop: spacing.md },
  preview: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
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
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});

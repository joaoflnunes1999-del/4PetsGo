import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { PET_SECTIONS, PetInfoSection } from '@/components/pets/PetInfoSection';
import { EmptyState, Screen, Text } from '@/components/ui';
import { useAppStore } from '@/store/useAppStore';
import { spacing } from '@/theme';

/** "À propos": everything about the animal, opened from its profile (founder, 30/11/2026). */
export default function PetAbout() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const pet = useAppStore((s) => s.pets.find((p) => p.id === id));

  if (!pet) {
    return (
      <Screen back>
        <EmptyState icon="search" title="Profil introuvable" body="Cet animal a peut-être été supprimé." />
      </Screen>
    );
  }

  return (
    <Screen back title={`À propos de ${pet.name}`}>
      {pet.bio ? <Text variant="body">{pet.bio}</Text> : null}
      {PET_SECTIONS.map((s) => (
        <View key={s.value} style={styles.block} testID={`about-${s.value}`}>
          <Text variant="displayS">{s.label}</Text>
          <PetInfoSection pet={pet} tab={s.value} />
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({ block: { gap: spacing.sm } });

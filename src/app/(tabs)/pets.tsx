import { router } from 'expo-router';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { AddPetTile, PetTile } from '@/components/pets/PetTile';
import { Button, Card, EmptyState, Icon, Screen, Text } from '@/components/ui';
import { useAppStore } from '@/store/useAppStore';
import { colors, layout, radius, spacing } from '@/theme';

export default function PetsTab() {
  const pets = useAppStore((s) => s.pets);
  const owner = useAppStore((s) => s.owner);
  const activeRequest = useAppStore((s) => s.requests.find((r) => r.status === 'open' || r.status === 'locked'));
  const { width } = useWindowDimensions();
  const content = Math.min(width, layout.maxContentWidth) - layout.screenPadding * 2;
  const tile = (content - layout.gridGap) / 2;

  return (
    <Screen hero={{ title: 'Mes animaux', subtitle: owner?.firstName ? `Bonjour ${owner.firstName}` : undefined }}>
      {pets.length === 0 ? (
        <EmptyState icon="mci:paw" title="Aucun animal pour l’instant" body="Créez le profil de votre compagnon : photo, personnalité, routine et soins.">
          <Button label="Ajouter un animal" icon="plus" onPress={() => router.push('/pet/new')} testID="add-pet-empty" />
        </EmptyState>
      ) : (
        <View style={[styles.grid, { gap: layout.gridGap }]}>
          {pets.map((p) => (
            <PetTile key={p.id} pet={p} size={tile} onPress={() => router.push({ pathname: '/pet/[id]', params: { id: p.id } })} />
          ))}
          <AddPetTile size={tile} onPress={() => router.push('/pet/new')} />
        </View>
      )}
      {pets.length > 0 ? (
        <Card style={styles.next} testID="pets-next-step">
          <View style={styles.nextIcon}>
            <Icon name={activeRequest ? 'message-circle' : 'search'} size={22} color="primary" />
          </View>
          <View style={styles.flex}>
            <Text variant="title">{activeRequest ? 'Votre demande est en cours' : 'Besoin d’une garde ?'}</Text>
            <Text variant="caption" color="textMuted">
              {activeRequest
                ? 'Suivez les propositions des Pet Sitters et confirmez la mission.'
                : `Trouvez un Pet Sitter de confiance pour ${pets.length > 1 ? 'vos animaux' : pets[0].name}, près de chez vous.`}
            </Text>
            <Button
              label={activeRequest ? 'Voir ma demande' : 'Rechercher un Pet Sitter'}
              size="sm"
              fullWidth={false}
              onPress={() =>
                activeRequest ? router.push({ pathname: '/request/[id]', params: { id: activeRequest.id } }) : router.push('/search')
              }
              style={styles.nextButton}
            />
          </View>
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.xl },
  flex: { flex: 1, gap: spacing.xs },
  next: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  nextIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.brandSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextButton: { alignSelf: 'flex-start', marginTop: spacing.xs },
});

import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { openFromPress } from '@/components/motion/ExpandHost';
import { Rating } from '@/components/sitters/Rating';
import { SitterAvatar } from '@/components/sitters/SitterAvatar';
import { ProBadge } from '@/components/pro/ProBadge';
import { isProActive } from '@/features/pro/pro';
import { Button, Card, EmptyState, Icon, Screen, Tappable, Text } from '@/components/ui';
import { sitterPlaceName } from '@/features/sitters/cities';
import { useSittersOnOpen } from '@/lib/useSittersOnOpen';
import { findSitter, useAppStore } from '@/store/useAppStore';
import { colors, spacing } from '@/theme';
import { toggleFavorite } from '@/store/favorites';

/** The owner's favourite Pet Sitters (hearts on the home screen, the map card and the profile). */
export default function FavoritesScreen() {
  useSittersOnOpen();
  const ids = useAppStore((s) => s.favoriteSitterIds);
  const mySitter = useAppStore((s) => s.mySitter);
  const sitters = ids.map((id) => findSitter(id, mySitter)).filter((s) => !!s);

  return (
    <Screen back title="Favoris">
      {sitters.length === 0 ? (
        <EmptyState icon="heart" title="Aucun favori" body="Touchez le cœur d’un Pet Sitter pour le retrouver ici.">
          <Button label="Trouver un Pet Sitter" onPress={() => router.push('/search')} testID="favorites-search" />
        </EmptyState>
      ) : (
        <View style={styles.list} testID="favorites-list">
          {sitters.map((s) => (
            <Card key={s.id} style={styles.card} testID={`favorites-${s.id}`}>
              <Tappable
                accessibilityRole="button"
                accessibilityLabel={`Profil de ${s.firstName}`}
                onPress={(e) => openFromPress(e, () => router.push({ pathname: '/sitter/[id]', params: { id: s.id } }))}
                style={styles.main}>
                <SitterAvatar sitter={s} size={56} />
                <View style={styles.flex}>
                  <View style={styles.nameRow}>
                    <Text variant="title" numberOfLines={1} style={styles.nameText}>
                      {s.firstName}
                    </Text>
                    {isProActive(s.proUntil) ? <ProBadge testID={`favorites-pro-${s.id}`} /> : null}
                  </View>
                  <Rating sitter={s} />
                  <View style={styles.place}>
                    <Icon name="map-pin" size={14} color="textMuted" />
                    <Text variant="caption" color="textMuted">
                      {sitterPlaceName(s)}
                    </Text>
                  </View>
                </View>
              </Tappable>
              <Tappable
                accessibilityRole="button"
                accessibilityLabel={`Retirer ${s.firstName} des favoris`}
                onPress={() => toggleFavorite(s.id)}
                style={styles.heart}
                testID={`favorites-remove-${s.id}`}>
                <Icon name="heart-fill" size={24} color={colors.favorite} />
              </Tappable>
            </Card>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  nameText: { flexShrink: 1 },
  place: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  heart: { padding: spacing.xs },
});

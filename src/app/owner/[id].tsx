import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Button, Card, EmptyState, Icon, Screen, SkeletonLines, Tappable, Text } from '@/components/ui';
import { getBreed } from '@/features/pets/breeds';
import { fetchPublicOwner, type PublicOwner } from '@/lib/remote';
import { colors, radius, spacing, themedStyles } from '@/theme';
import { SPECIES_INFO, speciesIcon } from '@/features/pets/species';

/**
 * An Owner's public page, opened from the Pet Sitters' search by username (founder's request of 04/12/2026): the
 * username, the photo and the pets, each opening its public profile. No address, no contact: the conversation
 * happens in a request and its mission.
 */
export default function OwnerPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [owner, setOwner] = useState<PublicOwner | null>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    fetchPublicOwner(id)
      .then((o) => alive && setOwner(o ?? null))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [id, attempt]);

  if (failed) {
    return (
      <Screen back title="Propriétaire">
        <EmptyState icon="wifi-off" title="Connexion impossible" body="Vérifiez votre connexion internet, puis réessayez.">
          <Button
            label="Réessayer"
            icon="refresh-cw"
            onPress={() => {
              setFailed(false);
              setOwner(undefined);
              setAttempt((n) => n + 1);
            }}
            testID="owner-retry"
          />
        </EmptyState>
      </Screen>
    );
  }

  if (owner === undefined) {
    return (
      <Screen back title="Propriétaire">
        <SkeletonLines lines={5} />
      </Screen>
    );
  }
  if (owner === null) {
    return (
      <Screen back title="Propriétaire">
        <EmptyState icon="user-x" title="Profil introuvable" body="Ce propriétaire n’existe plus ou son compte a été supprimé." />
      </Screen>
    );
  }
  return (
    <Screen back title={`@${owner.handle}`}>
      <Card style={styles.head}>
        {owner.avatarUrl ? (
          <Image source={{ uri: owner.avatarUrl }} style={styles.avatar} contentFit="cover" />
        ) : (
          <View style={[styles.avatar, styles.avatarEmpty]}>
            <Icon name="user" size={28} color="textMuted" />
          </View>
        )}
        <View style={styles.flex}>
          <Text variant="displayS" raw testID="owner-page-handle">
            @{owner.handle}
          </Text>
          <View style={styles.meta}>
            <Text variant="callout" color="textMuted">
              Propriétaire
            </Text>
            <Icon name="mci:paw" size={14} color="textMuted" />
            <Text variant="callout" color="textMuted" raw>
              {String(owner.pets.length)}
            </Text>
          </View>
        </View>
      </Card>
      <Text variant="title">Ses animaux</Text>
      {owner.pets.length === 0 ? (
        <Text variant="callout" color="textMuted">
          Aucun animal pour le moment.
        </Text>
      ) : (
        <Card padded={false} style={styles.list}>
          {owner.pets.map((p) => (
            <Tappable
              key={p.id}
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/animal/[id]', params: { id: p.id } })}
              style={styles.row}
              testID={`owner-pet-${p.name}`}>
              {p.photoUri ? (
                <Image source={{ uri: p.photoUri }} style={styles.pet} contentFit="cover" />
              ) : (
                <View style={[styles.pet, styles.avatarEmpty]}>
                  <Icon name={speciesIcon(p.species)} size={22} color="primary" />
                </View>
              )}
              <View style={styles.flex}>
                <Text variant="bodyStrong" raw>
                  {p.name}
                </Text>
                <Text variant="caption" color="textMuted">
                  {getBreed(p.breedId)?.name ?? SPECIES_INFO[p.species].name}
                </Text>
              </View>
              <Icon name="chevron-right" size={18} color="textSubtle" />
            </Tappable>
          ))}
        </Card>
      )}
    </Screen>
  );
}

const styles = themedStyles(() => ({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatar: { width: 64, height: 64, borderRadius: radius.pill },
  avatarEmpty: { backgroundColor: colors.brandSurface, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  list: { overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  pet: { width: 48, height: 48, borderRadius: radius.pill },
}));

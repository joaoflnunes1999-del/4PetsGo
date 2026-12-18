import { hoursLeft } from '@/features/photos/stories';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { AnimatedIcon, Button, Icon, EmptyState, RevealImage, Screen, Tappable, Text, Skeleton } from '@/components/ui';
import { likeSummary } from '@/features/likes/likes';
import { getBreed } from '@/features/pets/breeds';
import { fetchPetCounts, fetchPhotoLikes, fetchPublicPet, type PublicPet } from '@/lib/remote';
import { toggleFollow, useFeedStore } from '@/store/feed';
import { haptic } from '@/lib/haptics';
import { toggleLike } from '@/store/likes';
import { useAppStore } from '@/store/useAppStore';
import { colors, radius, spacing, themedStyles } from '@/theme';

type Likes = Record<string, { count: number; mine: boolean }>;

/**
 * Another member's pet (galleries are public to signed-in members, decision of 25/11/2026), as a feed of photos:
 * tap the heart, or double-tap the photo, to like it (founder's request, 02/12/2026); the owner is notified.
 */
export default function PublicPetScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const uid = useAppStore((s) => s.sync?.uid);
  const [pet, setPet] = useState<PublicPet | null>();
  const [likes, setLikes] = useState<Likes>({});
  const [error, setError] = useState<string>();
  const lastTap = useRef<{ id: string; at: number }>(undefined);
  // Pet Sitters follow pets (founder's request of 07/12/2026): « Suivre » and the page's counts, numbers only.
  const isSitter = useAppStore((s) => s.role === 'sitter');
  const following = useFeedStore((s) => s.follows.includes(id));
  const [counts, setCounts] = useState<{ photos: number; followers: number; likes: number }>();
  useEffect(() => {
    if (!uid) return;
    let live = true;
    fetchPetCounts(id).then((c) => live && setCounts(c)).catch(() => undefined);
    useFeedStore.getState().markSeen(id);
    return () => {
      live = false;
    };
  }, [id, uid, following]);
  const follow = async () => {
    if (!following) haptic('light');
    const res = await toggleFollow(id, !following);
    if (!res.ok) setError(res.error);
  };

  // A failed read (network) is not « not found »: it offers « Réessayer » (UX review, rule 7).
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    fetchPublicPet(id)
      .then(async (p) => {
        if (!live) return;
        setPet(p ?? null);
        if (p) setLikes(likeSummary(await fetchPhotoLikes(p.photos.map((x) => x.id)), uid));
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [id, uid, attempt]);
  const retry = () => {
    setFailed(false);
    setPet(undefined);
    setAttempt((n) => n + 1);
  };

  const like = async (photoId: string, value: boolean) => {
    const before = likes[photoId] ?? { count: 0, mine: false };
    if (before.mine === value) return;
    // Shown at once, put back if the server refuses; a light tick on the iPhone (UX review, rule 11).
    if (value) haptic('light');
    setLikes((l) => ({ ...l, [photoId]: { count: before.count + (value ? 1 : -1), mine: value } }));
    const res = await toggleLike(photoId, value);
    if (!res.ok) {
      setLikes((l) => ({ ...l, [photoId]: before }));
      setError(res.error);
    }
  };

  if (failed) {
    return (
      <Screen back title="Profil de l’animal">
        <EmptyState icon="wifi-off" title="Connexion impossible" body="Vérifiez votre connexion internet, puis réessayez.">
          <Button label="Réessayer" icon="refresh-cw" onPress={retry} testID="animal-retry" />
        </EmptyState>
      </Screen>
    );
  }
  if (pet === undefined) {
    return (
      <Screen back title="Profil de l’animal">
        <View style={styles.loading} testID="animal-loading">
          <Skeleton width={96} height={96} round />
          <Skeleton width="45%" height={22} />
          <Skeleton width="100%" height={320} />
        </View>
      </Screen>
    );
  }
  if (pet === null) {
    return (
      <Screen back title="Profil de l’animal">
        <EmptyState icon="image" title="Profil introuvable" body="Cet animal n’est plus visible." />
      </Screen>
    );
  }

  return (
    <Screen back title={pet.name}>
      <View style={styles.head}>
        <Text variant="displayS" raw>
          {pet.name}
        </Text>
        <Text variant="callout" color="textMuted">
          {[getBreed(pet.breedId).name, pet.ownerHandle ? `@${pet.ownerHandle}` : ''].filter(Boolean).join(' · ')}
        </Text>
        {pet.bio ? (
          <Text variant="body" raw>
            {pet.bio}
          </Text>
        ) : null}
        {counts ? (
          <View style={styles.counts} testID="animal-counts">
            {[
              [counts.photos, counts.photos > 1 ? 'photos' : 'photo'],
              [counts.followers, counts.followers > 1 ? 'abonnés' : 'abonné'],
              [counts.likes, 'j’aime'],
            ].map(([n, label]) => (
              <View key={String(label)} style={styles.count}>
                <Text variant="title" raw>
                  {String(n)}
                </Text>
                <Text variant="caption" color="textMuted">
                  {String(label)}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
        {isSitter ? (
          <Button
            label={following ? 'Suivi' : 'Suivre'}
            icon={following ? 'check' : 'plus'}
            variant={following ? 'secondary' : 'primary'}
            onPress={() => void follow()}
            testID="animal-follow"
          />
        ) : null}
      </View>

      {pet.photos.length === 0 ? <EmptyState icon="image" title="Aucune photo pour l’instant" body="Les photos de l’animal apparaîtront ici." /> : null}

      {pet.photos.map((ph) => {
        const l = likes[ph.id] ?? { count: 0, mine: false };
        return (
          <View key={ph.id} style={styles.post} testID={`public-photo-${ph.id}`}>
            {ph.expiresAt ? (
              <View style={styles.storyChip} testID={`public-story-${ph.id}`}>
                <Icon name="clock" size={12} color="accentStrong" />
                <Text variant="caption" color="accentStrong" style={styles.storyText}>
                  {`Story · encore ${hoursLeft(ph.expiresAt)} h`}
                </Text>
              </View>
            ) : null}
            <Tappable
              accessibilityRole="imagebutton"
              accessibilityLabel="Toucher deux fois pour aimer"
              onPress={() => {
                const now = Date.now();
                if (lastTap.current?.id === ph.id && now - lastTap.current.at < 350) void like(ph.id, true);
                lastTap.current = { id: ph.id, at: now };
              }}>
              <RevealImage source={{ uri: ph.uri }} style={styles.photo} contentFit="cover" />
            </Tappable>
            <View style={styles.bar}>
              <Tappable
                accessibilityRole="button"
                accessibilityLabel={l.mine ? 'Je n’aime plus' : 'J’aime'}
                onPress={() => void like(ph.id, !l.mine)}
                style={styles.heart}
                testID={`like-${ph.id}`}>
                <AnimatedIcon name={l.mine ? 'mci:heart' : 'mci:heart-outline'} size={26} color={l.mine ? 'danger' : 'text'} />
              </Tappable>
              <Text variant="bodyStrong">{l.count === 0 ? 'Soyez le premier à aimer' : l.count === 1 ? '1 j’aime' : `${l.count} j’aime`}</Text>
            </View>
            {ph.caption ? (
              <Text variant="callout" raw>
                {ph.caption}
              </Text>
            ) : null}
          </View>
        );
      })}
      {error ? (
        <Text variant="caption" color="danger">
          {error}
        </Text>
      ) : null}
    </Screen>
  );
}

const styles = themedStyles(() => ({
  storyChip: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', backgroundColor: colors.accentSoft, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 3 },
  storyText: { fontWeight: '700' },
  loading: { alignItems: 'center', gap: spacing.md },
  head: { gap: spacing.xs },
  counts: { flexDirection: 'row', gap: spacing.xl, marginVertical: spacing.sm },
  count: { alignItems: 'center' },
  post: { gap: spacing.sm },
  photo: { width: '100%', aspectRatio: 1, borderRadius: radius.lg, backgroundColor: colors.surfaceMuted },
  bar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  heart: { padding: 2 },
}));

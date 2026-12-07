import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { SitterAdBanner } from '@/components/home/SitterAdBanner';
import { SitterNotifications } from '@/components/notifications/SitterNotifications';
import { OwnerSearch } from '@/components/profile/OwnerSearch';
import { AnimatedIcon, Button, Card, EmptyState, Icon, RevealImage, Screen, Skeleton, Tappable, Text } from '@/components/ui';
import { SUGGESTION_LABEL, bannerIndex, newestOf, clientOwnerIds, hasNew, storyOrder } from '@/features/feed/feed';
import { likeSummary, timeAgo } from '@/features/likes/likes';
import { getBreed } from '@/features/pets/breeds';
import { getCity } from '@/features/sitters/cities';
import { currentLanguage, tr } from '@/i18n';
import { haptic } from '@/lib/haptics';
import { fetchFeed, fetchFollowSuggestions, fetchFollowedPetIds, fetchPhotoLikes, type FeedPet, type FeedPost, type FollowSuggestion } from '@/lib/remote';
import { isSupabaseConfigured } from '@/lib/supabase';
import { toggleFollow, useFeedStore } from '@/store/feed';
import { toggleLike } from '@/store/likes';
import { useAppStore } from '@/store/useAppStore';
import { colors, radius, spacing } from '@/theme';

type Likes = Record<string, { count: number; mine: boolean }>;
const EMPTY: { pets: FeedPet[]; posts: FeedPost[] } = { pets: [], posts: [] };

/**
 * The Pet Sitter's home (founder's request of 07/12/2026, mock-ups approved the same day): the member search (moved
 * from Demandes), the pets they follow in a story row (coloured ring = new photos), then the feed of their new photos
 * like Instagram, and pets to follow (their clients, their requests, near them: the city only, never an address).
 */
export function FeedScreen() {
  const uid = useAppStore((s) => s.sync?.uid);
  const firstName = useAppStore((s) => s.mySitter?.firstName);
  const myId = useAppStore((s) => s.mySitter?.id);
  const requests = useAppStore((s) => s.requests);
  const follows = useFeedStore((s) => s.follows);
  const seen = useFeedStore((s) => s.seen);
  const live = isSupabaseConfigured && !!uid;
  const lang = useAppStore((s) => s.language) ?? currentLanguage();

  const [loaded, setFeed] = useState<{ pets: FeedPet[]; posts: FeedPost[] }>();
  const [loadedSuggestions, setSuggestions] = useState<FollowSuggestion[]>();
  const [likes, setLikes] = useState<Likes>({});
  const [failed, setFailed] = useState(false);
  const [error, setError] = useState<string>();
  const lastTap = useRef<{ id: string; at: number }>(undefined);
  // The newest photo shown at the previous load: the photos posted after it come above the banner, which moves
  // down as they arrive (founder's request, 07/12/2026).
  const [lastVisit, setLastVisit] = useState<string>();
  const feed = live ? loaded : EMPTY;
  const suggestions = live ? loadedSuggestions : [];

  // Reloaded on pull-to-refresh, after a follow and on « Réessayer » (version bump).
  const [version, setVersion] = useState(0);
  const load = useCallback(async () => setVersion((v) => v + 1), []);
  useEffect(() => {
    if (!live || !uid) return; // demo: no other members, an empty feed
    let alive = true;
    (async () => {
      const ids = await fetchFollowedPetIds(uid);
      const [f, s] = await Promise.all([fetchFeed(ids), fetchFollowSuggestions()]);
      const l = likeSummary(await fetchPhotoLikes(f.posts.map((p) => p.photoId)), uid);
      return { ids, f, s, l };
    })()
      .then(({ ids, f, s, l }) => {
        if (!alive) return;
        useFeedStore.getState().setFollows(ids);
        setFeed(f);
        setSuggestions(s);
        setLikes(l);
        setFailed(false);
        // Read once the stored state is loaded, before this load is recorded.
        setLastVisit(useFeedStore.getState().seenUpTo ?? '');
        const newest = newestOf(f.posts);
        if (newest) useFeedStore.getState().setSeenUpTo(newest);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [live, uid, version]);

  const clients = useMemo(() => clientOwnerIds(requests, myId), [requests, myId]);
  const petById = useMemo(() => new Map((feed?.pets ?? []).map((p) => [p.id, p])), [feed]);
  const stories = useMemo(() => storyOrder((feed?.pets ?? []).filter((p) => follows.includes(p.id)), seen), [feed, follows, seen]);
  const posts = (feed?.posts ?? []).filter((p) => follows.includes(p.petId));
  const toFollow = (suggestions ?? []).filter((s) => !follows.includes(s.petId));

  const like = async (photoId: string, value: boolean) => {
    const before = likes[photoId] ?? { count: 0, mine: false };
    if (before.mine === value) return;
    if (value) haptic('light');
    setLikes((l) => ({ ...l, [photoId]: { count: before.count + (value ? 1 : -1), mine: value } }));
    const res = await toggleLike(photoId, value);
    if (!res.ok) {
      setLikes((l) => ({ ...l, [photoId]: before }));
      setError(res.error);
    }
  };
  const follow = async (petId: string, value: boolean) => {
    if (value) haptic('light');
    const res = await toggleFollow(petId, value);
    if (!res.ok) setError(res.error);
    else if (value) void load();
  };
  const openPet = (petId: string) => {
    useFeedStore.getState().markSeen(petId);
    router.push({ pathname: '/animal/[id]', params: { id: petId } });
  };

  return (
    <Screen onRefresh={load} hero={{ subtitle: 'Bonjour', title: `${firstName ?? ''} 👋`, right: <SitterNotifications /> }}>
      <OwnerSearch />

      {stories.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.stories} testID="feed-stories">
          {stories.map((p) => (
            <Tappable key={p.id} accessibilityRole="button" accessibilityLabel={p.name} onPress={() => openPet(p.id)} style={styles.story} testID={`feed-story-${p.id}`}>
              <View style={[styles.ring, hasNew(p, seen) ? styles.ringNew : styles.ringSeen]}>
                {p.avatarUri ? <Image source={{ uri: p.avatarUri }} style={styles.storyImg} contentFit="cover" /> : <View style={[styles.storyImg, styles.noImg]}><Icon name={p.species === 'cat' ? 'mci:cat' : 'mci:dog'} size={26} color="textSubtle" /></View>}
              </View>
              <Text variant="caption" numberOfLines={1} raw style={styles.storyName}>
                {p.name}
              </Text>
            </Tappable>
          ))}
        </ScrollView>
      ) : null}

      {feed === undefined ? (
        <View style={styles.loading} testID="feed-loading">
          <Skeleton width="100%" height={56} />
          <Skeleton width="100%" height={300} />
        </View>
      ) : failed ? (
        <EmptyState icon="wifi-off" title="Connexion impossible" body="Le fil n’a pas pu être chargé. Vérifiez votre connexion internet, puis réessayez.">
          <Button label="Réessayer" icon="refresh-cw" onPress={() => void load()} testID="feed-retry" />
        </EmptyState>
      ) : null}

      {posts.length === 0 && feed ? <SitterAdBanner /> : null}
      {posts.map((post, i) => {
        const pet = petById.get(post.petId);
        if (!pet) return null;
        const banner = i === bannerIndex(posts, lastVisit) ? <SitterAdBanner key="ad" /> : null;
        const l = likes[post.photoId] ?? { count: 0, mine: false };
        return (
          <View key={post.photoId} style={styles.postWrap}>
          {banner}
          <Card style={styles.post} testID={`feed-post-${post.photoId}`}>
            <Tappable accessibilityRole="button" accessibilityLabel={pet.name} onPress={() => openPet(pet.id)} style={styles.postHead}>
              {pet.avatarUri ? <Image source={{ uri: pet.avatarUri }} style={styles.avatar} contentFit="cover" /> : <View style={[styles.avatar, styles.noImg]} />}
              <View style={styles.flex}>
                <Text variant="bodyStrong" raw>
                  {pet.name}
                </Text>
                <Text variant="caption" color="textMuted" raw>
                  {[pet.ownerHandle ? `@${pet.ownerHandle}` : '', timeAgo(post.createdAt)].filter(Boolean).join(' · ')}
                </Text>
              </View>
              {clients.has(pet.ownerId) ? (
                <View style={styles.client}>
                  <Text variant="caption" color="primary" style={styles.bold}>
                    Votre client
                  </Text>
                </View>
              ) : null}
            </Tappable>
            <Tappable
              accessibilityRole="imagebutton"
              accessibilityLabel="Toucher deux fois pour aimer"
              onPress={() => {
                const now = Date.now();
                if (lastTap.current?.id === post.photoId && now - lastTap.current.at < 350) void like(post.photoId, true);
                lastTap.current = { id: post.photoId, at: now };
              }}>
              <RevealImage source={{ uri: post.uri }} style={styles.photo} contentFit="cover" />
            </Tappable>
            <View style={styles.bar}>
              <Tappable accessibilityRole="button" accessibilityLabel={l.mine ? 'Je n’aime plus' : 'J’aime'} onPress={() => void like(post.photoId, !l.mine)} testID={`feed-like-${post.photoId}`}>
                <AnimatedIcon name={l.mine ? 'mci:heart' : 'mci:heart-outline'} size={26} color={l.mine ? 'danger' : 'text'} />
              </Tappable>
              <Text variant="bodyStrong">{l.count === 0 ? 'Soyez le premier à aimer' : l.count === 1 ? '1 j’aime' : `${l.count} j’aime`}</Text>
            </View>
            {post.caption ? (
              <Text variant="callout" raw>
                {post.caption}
              </Text>
            ) : null}
          </Card>
          </View>
        );
      })}
      {posts.length > 0 && bannerIndex(posts, lastVisit) >= posts.length ? <SitterAdBanner /> : null}

      {feed && !failed && posts.length === 0 ? (
        <EmptyState icon="mci:paw" title="Votre fil est vide" body="Suivez les animaux de vos clients et ceux près de chez vous : leurs nouvelles photos arriveront ici." />
      ) : null}

      {toFollow.length ? (
        <View style={styles.section} testID="feed-suggestions">
          <Text variant="title">Animaux à suivre</Text>
          <Text variant="callout" color="textMuted">
            Vos clients et les animaux près de chez vous
          </Text>
          {toFollow.slice(0, 6).map((s) => (
            <Card key={s.petId} style={styles.sugg}>
              <Tappable accessibilityRole="button" accessibilityLabel={s.name} onPress={() => openPet(s.petId)} style={styles.suggMain}>
                {s.photoUri ? <Image source={{ uri: s.photoUri }} style={styles.suggImg} contentFit="cover" /> : <View style={[styles.suggImg, styles.noImg]} />}
                <View style={styles.flex}>
                  <Text variant="bodyStrong" raw>
                    {s.name}
                  </Text>
                  <Text variant="caption" color="textMuted">
                    {`${getBreed(s.breedId).name} · ${s.reason === 'city' || s.reason === 'country' ? getCity(s.cityId).name : tr(SUGGESTION_LABEL[s.reason], lang)}`}
                  </Text>
                </View>
              </Tappable>
              <Button label="Suivre" size="sm" onPress={() => void follow(s.petId, true)} testID={`feed-follow-${s.petId}`} />
            </Card>
          ))}
          {toFollow.some((s) => s.photoUri) ? (
            <>
              <Text variant="title" style={styles.gridTitle}>
                Nouvelles photos près de vous
              </Text>
              <View style={styles.grid}>
                {toFollow
                  .filter((s) => s.photoUri)
                  .slice(0, 9)
                  .map((s) => (
                    <Tappable key={s.petId} accessibilityRole="imagebutton" accessibilityLabel={s.name} onPress={() => openPet(s.petId)} style={styles.cell}>
                      <Image source={{ uri: s.photoUri }} style={styles.cellImg} contentFit="cover" />
                    </Tappable>
                  ))}
              </View>
            </>
          ) : null}
        </View>
      ) : null}

      {error ? (
        <Text variant="caption" color="danger">
          {error}
        </Text>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bold: { fontWeight: '700' },
  loading: { gap: spacing.md },
  stories: { gap: spacing.md, paddingVertical: spacing.xs },
  story: { width: 70, alignItems: 'center', gap: 4 },
  ring: { width: 66, height: 66, borderRadius: radius.pill, padding: 3 },
  ringNew: { backgroundColor: colors.accent },
  ringSeen: { backgroundColor: colors.border },
  storyImg: { width: '100%', height: '100%', borderRadius: radius.pill, borderWidth: 2, borderColor: colors.background },
  storyName: { maxWidth: 70, textAlign: 'center' },
  noImg: { backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  post: { gap: spacing.sm },
  postWrap: { gap: spacing.md },
  postHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  avatar: { width: 38, height: 38, borderRadius: radius.pill },
  client: { backgroundColor: colors.brandSurface, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 3 },
  photo: { width: '100%', aspectRatio: 1, borderRadius: radius.md, backgroundColor: colors.surfaceMuted },
  bar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  section: { gap: spacing.sm },
  sugg: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  suggMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  suggImg: { width: 52, height: 52, borderRadius: radius.pill },
  gridTitle: { marginTop: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 3, borderRadius: radius.md, overflow: 'hidden' },
  cell: { width: '32.6%', aspectRatio: 1 },
  cellImg: { width: '100%', height: '100%' },
});

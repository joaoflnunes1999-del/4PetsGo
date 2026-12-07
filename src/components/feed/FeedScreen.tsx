import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { SitterAdBanner } from '@/components/home/SitterAdBanner';
import { SitterNotifications } from '@/components/notifications/SitterNotifications';
import { OwnerSearch } from '@/components/profile/OwnerSearch';
import { Button, Card, EmptyState, Icon, Screen, Skeleton, Tappable, Text } from '@/components/ui';
import { FeedPosts } from '@/components/feed/FeedPosts';
import { useNearbyFeed } from '@/components/feed/useNearbyFeed';
import { SUGGESTION_LABEL, bannerIndex, clientOwnerIds, hasNew, storyOrder } from '@/features/feed/feed';
import { getBreed } from '@/features/pets/breeds';
import { getCity } from '@/features/sitters/cities';
import { currentLanguage, tr } from '@/i18n';
import { haptic } from '@/lib/haptics';
import { fetchFeed, fetchFollowSuggestions, fetchFollowedPetIds, type FeedPet, type FollowSuggestion } from '@/lib/remote';
import { isSupabaseConfigured } from '@/lib/supabase';
import { toggleFollow, useFeedStore } from '@/store/feed';
import { useAppStore } from '@/store/useAppStore';
import { colors, radius, spacing } from '@/theme';



/**
 * The Pet Sitter's home (founder's request of 07/12/2026, mock-ups approved the same day): the member search (moved
 * from Demandes), the pets they follow in a story row (coloured ring = new photos), then the feed like Instagram:
 * every new photo within 30 km, their own pets' and the pets they follow (founder's decision of 07/12/2026, the
 * server decides: `nearby_feed`), and pets to follow (the city only, never an address).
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
  const feed = useNearbyFeed();

  const [storyPets, setStoryPets] = useState<FeedPet[]>([]);
  const [loadedSuggestions, setSuggestions] = useState<FollowSuggestion[]>();
  const [error, setError] = useState<string>();
  const suggestions = live ? loadedSuggestions : [];

  // Followed pets (story row) and suggestions; reloaded on pull-to-refresh and after a follow.
  const [version, setVersion] = useState(0);
  const load = useCallback(async () => {
    setVersion((v) => v + 1);
    feed.reload();
  }, [feed]);
  useEffect(() => {
    if (!live || !uid) return; // demo: no other members, an empty feed
    let alive = true;
    (async () => {
      const ids = await fetchFollowedPetIds(uid);
      const [f, s] = await Promise.all([fetchFeed(ids, 60), fetchFollowSuggestions()]);
      return { ids, f, s };
    })()
      .then(({ ids, f, s }) => {
        if (!alive) return;
        useFeedStore.getState().setFollows(ids);
        setStoryPets(f.pets);
        setSuggestions(s);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [live, uid, version]);

  const clients = useMemo(() => clientOwnerIds(requests, myId), [requests, myId]);
  const stories = useMemo(() => storyOrder(storyPets.filter((p) => follows.includes(p.id)), seen), [storyPets, follows, seen]);
  const toFollow = (suggestions ?? []).filter((s) => !follows.includes(s.petId));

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

      {!feed.loaded ? (
        <View style={styles.loading} testID="feed-loading">
          <Skeleton width="100%" height={56} />
          <Skeleton width="100%" height={300} />
        </View>
      ) : feed.failed ? (
        <EmptyState icon="wifi-off" title="Connexion impossible" body="Le fil n’a pas pu être chargé. Vérifiez votre connexion internet, puis réessayez.">
          <Button label="Réessayer" icon="refresh-cw" onPress={() => void load()} testID="feed-retry" />
        </EmptyState>
      ) : null}

      {feed.loaded && feed.posts.length === 0 ? <SitterAdBanner /> : null}
      {feed.posts.length ? (
        <FeedPosts
          posts={feed.posts}
          pets={feed.pets}
          clientIds={clients}
          banner={<SitterAdBanner key="ad" />}
          bannerAt={bannerIndex(feed.posts, feed.lastVisit)} // photos newer than the previous visit come above the banner
          hasMore={feed.hasMore}
          loadingMore={feed.loadingMore}
          onMore={feed.more}
        />
      ) : null}

      {feed.loaded && !feed.failed && feed.posts.length === 0 ? (
        <EmptyState icon="mci:paw" title="Votre fil est vide" body="Les nouvelles photos des animaux à moins de 30 km et de ceux que vous suivez arriveront ici." />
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
  loading: { gap: spacing.md },
  stories: { gap: spacing.md, paddingVertical: spacing.xs },
  story: { width: 70, alignItems: 'center', gap: 4 },
  ring: { width: 66, height: 66, borderRadius: radius.pill, padding: 3 },
  ringNew: { backgroundColor: colors.accent },
  ringSeen: { backgroundColor: colors.border },
  storyImg: { width: '100%', height: '100%', borderRadius: radius.pill, borderWidth: 2, borderColor: colors.background },
  storyName: { maxWidth: 70, textAlign: 'center' },
  noImg: { backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  section: { gap: spacing.sm },
  sugg: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  suggMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  suggImg: { width: 52, height: 52, borderRadius: radius.pill },
});

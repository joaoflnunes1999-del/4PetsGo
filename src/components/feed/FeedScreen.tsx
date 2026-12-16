import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SitterAdBanner } from '@/components/home/SitterAdBanner';
import { SitterNotifications } from '@/components/notifications/SitterNotifications';
import { OwnerSearch } from '@/components/profile/OwnerSearch';
import { Button, EmptyState, IconButton, Screen, Skeleton, Text } from '@/components/ui';
import { FeedPosts } from '@/components/feed/FeedPosts';
import { NewStorySheet } from '@/components/feed/NewStorySheet';
import { StoryRow } from '@/components/feed/StoryRow';
import { useNearbyFeed } from '@/components/feed/useNearbyFeed';
import { useShowcaseEditor } from '@/components/showcase/useShowcase';
import { bannerIndex, withMyStories } from '@/features/feed/feed';
import { isProActive } from '@/features/pro/pro';
import { useStoryStore } from '@/store/stories';
import { useAppStore } from '@/store/useAppStore';
import { colors, gradients, spacing } from '@/theme';

/**
 * The Pet Sitter's home (founder's request of 07/12/2026, mock-ups approved the same day): the member search (moved
 * from Demandes), then the stories and new showcase photos of the Pet Sitters Pro within 30 km (founder's decision of
 * 08/12/2026: only Pros publish, nobody follows pets any more; the server decides, `nearby_feed`). A Pet Sitter Pro
 * gets « Ma story » first in the row: the photo library opens from the tap, then « Nouvelle story » asks for its
 * description (10/12/2026) before publishing.
 */
export function FeedScreen() {
  const firstName = useAppStore((s) => s.mySitter?.firstName);
  const pro = useAppStore((s) => isProActive(s.mySitter?.proUntil));
  const me = useAppStore((s) => s.mySitter);
  const mine = useAppStore((s) => s.myShowcase);
  const feed = useNearbyFeed();
  const editor = useShowcaseEditor();
  const load = useCallback(async () => feed.reload(), [feed]);
  // My stories show at once, before the feed is read again (and in the demo, which has no server).
  // Stories and photos deleted in this session leave the feed at once.
  const removed = useStoryStore((s) => s.removed);
  const shown = useMemo(() => {
    const all = me ? withMyStories(feed, { id: me.id, name: me.firstName, avatarUri: me.photoUri }, mine ?? []) : feed;
    return removed.length ? { pets: all.pets, posts: all.posts.filter((p) => !removed.includes(p.photoId)) } : all;
  }, [feed, me, mine, removed]);
  const [pending, setPending] = useState<string>();
  const publish = async () => {
    const uri = await editor.pickStory();
    if (uri) setPending(uri);
  };
  const send = async (caption: string) => {
    if (!pending) return;
    if (await editor.publishStory(pending, caption)) {
      setPending(undefined);
      feed.reload();
    }
  };

  return (
    <Screen
      // Same mint-to-cream ground as the Owner's home (founder's request, 16/12/2026).
      background={colors.homeBackground}
      backgroundGradient={gradients.home}
      onRefresh={load}
      hero={{ subtitle: 'Bonjour', title: `${firstName ?? ''} 👋`, right: (
          // Messages, then the bell with the likes, as on the Owner's home (founder's request, 08/12/2026).
          <View style={styles.actions}>
            <IconButton icon="message-circle" accessibilityLabel="Messages" onPress={() => router.push('/messages')} testID="sitter-home-messages" />
            <SitterNotifications />
          </View>
        ),
      }}>
      <OwnerSearch />

      <StoryRow posts={shown.posts} pets={shown.pets} onPublish={pro ? () => void publish() : undefined} publishing={editor.busy} />
      <NewStorySheet uri={pending} busy={editor.busy} error={editor.error} onPublish={(c) => void send(c)} onClose={() => setPending(undefined)} />
      {editor.error && !pending ? (
        <Text variant="callout" color="danger" testID="my-story-error">
          {editor.error}
        </Text>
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

      {feed.loaded && shown.posts.length === 0 ? <SitterAdBanner onPublishStory={() => void publish()} /> : null}
      {shown.posts.length ? (
        <FeedPosts
          posts={shown.posts}
          pets={shown.pets}
          banner={<SitterAdBanner key="ad" onPublishStory={() => void publish()} />}
          bannerAt={bannerIndex(shown.posts, feed.lastVisit)} // photos newer than the previous visit come above the banner
          hasMore={feed.hasMore}
          loadingMore={feed.loadingMore}
          onMore={feed.more}
        />
      ) : null}

      {feed.loaded && !feed.failed && shown.posts.length === 0 ? (
        <EmptyState icon="mci:paw" title="Votre fil est vide" body="Les stories et les nouvelles photos des Pet Sitters Pro à moins de 30 km arriveront ici." />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: { gap: spacing.md },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});

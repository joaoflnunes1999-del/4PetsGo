import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { FeedPosts } from '@/components/feed/FeedPosts';
import type { NearbyFeed } from '@/components/feed/useNearbyFeed';
import { LocationSheet } from '@/components/map/LocationSheet';
import { Button, Card, Icon, Skeleton, Text } from '@/components/ui';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useAppStore } from '@/store/useAppStore';
import { colors, radius, spacing } from '@/theme';

/**
 * « Photos près de chez vous » on the Owner's home (founder's decision of 07/12/2026): the new photos of the pets
 * within 30 km and of their own pets. Without a position (refused at sign-up or cleared), a card asks for it: the
 * device's location or an address, as at sign-up; only a zone rounded to about 1 km reaches the server.
 */
export function OwnerNearbyFeed({ feed }: { feed: NearbyFeed }) {
  const signedIn = useAppStore((s) => !!s.sync?.uid);
  const located = useAppStore((s) => !!s.owner?.location);
  const [locate, setLocate] = useState(false);
  if (!isSupabaseConfigured || !signedIn) return null; // demo: no other members

  return (
    <View style={styles.section} testID="owner-feed">
      <Text variant="title">Photos près de chez vous</Text>
      {!located ? (
        <Card style={styles.ask} testID="owner-feed-locate">
          <View style={styles.askIcon}>
            <Icon name="map-pin" size={22} color="primary" />
          </View>
          <Text variant="bodyStrong" style={styles.center}>
            Ajoutez votre position pour voir les photos près de chez vous
          </Text>
          <Text variant="callout" color="textMuted" style={styles.center}>
            Les nouvelles photos des animaux à moins de 30 km apparaîtront ici. Votre adresse n’est jamais affichée.
          </Text>
          <Button label="Ajouter ma position" icon="map-pin" onPress={() => setLocate(true)} testID="owner-feed-locate-open" />
        </Card>
      ) : null}
      {!feed.loaded ? (
        <View style={styles.loading}>
          <Skeleton width="100%" height={300} />
        </View>
      ) : feed.failed ? (
        <Card style={styles.ask}>
          <Text variant="callout" color="textMuted" style={styles.center}>
            Les photos n’ont pas pu être chargées.
          </Text>
          <Button label="Réessayer" variant="secondary" icon="refresh-cw" onPress={feed.reload} testID="owner-feed-retry" />
        </Card>
      ) : feed.posts.length ? (
        <FeedPosts posts={feed.posts} pets={feed.pets} hasMore={feed.hasMore} loadingMore={feed.loadingMore} onMore={feed.more} />
      ) : located ? (
        <Text variant="callout" color="textMuted" testID="owner-feed-empty">
          Aucune nouvelle photo près de chez vous pour l’instant. Ajoutez celles de vos animaux depuis leur profil !
        </Text>
      ) : null}
      <LocationSheet
        visible={locate}
        onClose={() => {
          setLocate(false);
          // The zone leaves with the account sync (0.8 s), then the feed is read again.
          setTimeout(feed.reload, 2500);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md, width: '100%', maxWidth: 600, alignSelf: 'center' },
  loading: { gap: spacing.md },
  ask: { alignItems: 'center', gap: spacing.sm },
  askIcon: { width: 48, height: 48, borderRadius: radius.pill, backgroundColor: colors.brandSurface, alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
});

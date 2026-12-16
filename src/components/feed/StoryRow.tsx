import { Image } from 'expo-image';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ClubSkin } from '@/components/club/ClubSkin';
import { ProBadge } from '@/components/pro/ProBadge';
import { Icon, Tappable, Text } from '@/components/ui';
import { storyBubbles } from '@/features/feed/feed';
import { openStories } from './openStories';
import type { FeedPet, FeedPost } from '@/lib/remote';
import { useFeedStore } from '@/store/feed';
import { colors, radius, spacing } from '@/theme';
import { speciesIcon } from '@/features/pets/species';

/**
 * The story row at the top of the feed (07/12/2026, mock-ups approved the same day). Since 08/12/2026 only Pet
 * Sitters Pro publish stories: « Ma story » for a Pet Sitter Pro (`onPublish`), then one bubble per Pro with a live
 * story, a gold ring until opened and the Pro seal on the rim. A bubble opens the stories full screen (`/story`, like
 * Instagram, founder's request of 08/12/2026), the member's own included: there they are deleted. `onDark`: names in
 * cream on the forest band of the Owner home.
 */
export function StoryRow({ posts, pets, onPublish, publishing, onDark }: { posts: FeedPost[]; pets: FeedPet[]; onPublish?: () => void; publishing?: boolean; onDark?: boolean }) {
  const seen = useFeedStore((s) => s.seen);
  const follows = useFeedStore((s) => s.follows);
  const bubbles = storyBubbles(posts, pets, seen, follows);
  if (!bubbles.length && !onPublish) return null;

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} testID="story-row">
      {onPublish ? (
        <Tappable accessibilityRole="button" accessibilityLabel="Publier une story" accessibilityState={{ busy: !!publishing }} disabled={publishing} onPress={onPublish} style={styles.bubble} testID="my-story">
          <View style={[styles.ring, styles.add]}>
            <Icon name={publishing ? 'loader' : 'plus'} size={24} color="primary" />
          </View>
          <Text variant="caption" numberOfLines={1} style={styles.name}>
            Ma story
          </Text>
        </Tappable>
      ) : null}
      {bubbles.map(({ pet, isNew }) => (
        <Tappable
          key={pet.id}
          accessibilityRole="button"
          accessibilityLabel={pet.sitter ? `${pet.name}, Pet Sitter Pro` : pet.name}
          onPress={() => openStories(pet, posts)}
          style={styles.bubble}
          testID={`story-${pet.id}`}>
          <ClubSkin size={66} member={!!pet.club}>
            <View style={[styles.ring, isNew ? styles.ringNew : styles.ringSeen]}>
              {pet.avatarUri ? (
                <Image source={{ uri: pet.avatarUri }} style={styles.img} contentFit="cover" />
              ) : (
                <View style={[styles.img, styles.noImg]}>
                  <Icon name={pet.sitter ? 'user' : speciesIcon(pet.species)} size={26} color="textSubtle" />
                </View>
              )}
            </View>
            {pet.sitter ? (
              <View style={styles.pro} testID={`story-pro-${pet.id}`}>
                <ProBadge compact />
              </View>
            ) : null}
          </ClubSkin>
          <Text variant="caption" numberOfLines={1} raw color={onDark ? 'creamSoft' : 'text'} style={styles.name}>
            {pet.name}
          </Text>
        </Tappable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: spacing.md, paddingVertical: spacing.xs },
  bubble: { width: 72, alignItems: 'center', gap: 4 },
  ring: { width: 66, height: 66, borderRadius: radius.pill, padding: 3 },
  ringNew: { backgroundColor: colors.accent },
  ringSeen: { backgroundColor: colors.border },
  add: { borderWidth: 2, borderStyle: 'dashed', borderColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  img: { width: '100%', height: '100%', borderRadius: radius.pill, borderWidth: 2, borderColor: colors.background },
  noImg: { backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  // The Pro seal on the top-right rim, where the Owner Club medal sits.
  pro: { position: 'absolute', right: -4, top: -4, borderRadius: radius.pill, borderWidth: 2, borderColor: colors.background },
  name: { maxWidth: 72, textAlign: 'center' },
});

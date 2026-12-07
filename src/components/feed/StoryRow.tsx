import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ClubSkin } from '@/components/club/ClubSkin';
import { ActionSheet, Icon, Tappable, Text } from '@/components/ui';
import { storyBubbles } from '@/features/feed/feed';
import type { FeedPet, FeedPost } from '@/lib/remote';
import { useFeedStore } from '@/store/feed';
import { useAppStore } from '@/store/useAppStore';
import { colors, radius, spacing } from '@/theme';

/**
 * The story row at the top of the feed (07/12/2026, mock-ups approved the same day): « Ma story » for an Owner
 * (publish a 24 h story of one of their pets), then one bubble per pet with a live story, a gold ring until opened,
 * the Owner Club crown on members' pets. A bubble opens the pet's public page.
 */
export function StoryRow({ posts, pets, mine }: { posts: FeedPost[]; pets: FeedPet[]; mine?: boolean }) {
  const seen = useFeedStore((s) => s.seen);
  const follows = useFeedStore((s) => s.follows);
  const myPets = useAppStore((s) => s.pets);
  const [choose, setChoose] = useState(false);
  const bubbles = storyBubbles(posts, pets, seen, follows);
  const publish = (petId: string) => router.push({ pathname: '/pet/[id]', params: { id: petId, add: 'story' } });
  if (!bubbles.length && !(mine && myPets.length)) return null;

  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} testID="story-row">
        {mine && myPets.length ? (
          <Tappable
            accessibilityRole="button"
            accessibilityLabel="Publier une story"
            onPress={() => (myPets.length === 1 ? publish(myPets[0].id) : setChoose(true))}
            style={styles.bubble}
            testID="my-story">
            <View style={[styles.ring, styles.add]}>
              <Icon name="plus" size={24} color="primary" />
            </View>
            <Text variant="caption" numberOfLines={1} style={styles.name}>
              Ma story
            </Text>
          </Tappable>
        ) : null}
        {bubbles.map(({ pet, at, isNew }) => (
          <Tappable
            key={pet.id}
            accessibilityRole="button"
            accessibilityLabel={pet.name}
            onPress={() => {
              useFeedStore.getState().markSeen(pet.id, at);
              router.push({ pathname: '/animal/[id]', params: { id: pet.id } });
            }}
            style={styles.bubble}
            testID={`story-${pet.id}`}>
            <ClubSkin size={66} member={!!pet.club}>
              <View style={[styles.ring, isNew ? styles.ringNew : styles.ringSeen]}>
                {pet.avatarUri ? (
                  <Image source={{ uri: pet.avatarUri }} style={styles.img} contentFit="cover" />
                ) : (
                  <View style={[styles.img, styles.noImg]}>
                    <Icon name={pet.species === 'cat' ? 'mci:cat' : 'mci:dog'} size={26} color="textSubtle" />
                  </View>
                )}
              </View>
            </ClubSkin>
            <Text variant="caption" numberOfLines={1} raw style={styles.name}>
              {pet.name}
            </Text>
          </Tappable>
        ))}
      </ScrollView>
      <ActionSheet
        visible={choose}
        onClose={() => setChoose(false)}
        title="Publier une story"
        actions={myPets.map((p) => ({ label: p.name, icon: 'clock' as const, onPress: () => setTimeout(() => publish(p.id), 250), testID: `my-story-${p.id}` }))}
      />
    </>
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
  name: { maxWidth: 72, textAlign: 'center' },
});

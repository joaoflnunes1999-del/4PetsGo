import { Image } from "expo-image";
import { router } from "expo-router";
import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { StyleSheet, View } from "react-native";

import { ClubSkin } from "@/components/club/ClubSkin";
import { ProBadge } from "@/components/pro/ProBadge";
import { useShowcaseEditor } from "@/components/showcase/useShowcase";
import {
  AnimatedIcon,
  Button,
  Card,
  ConfirmSheet,
  Icon,
  RevealImage,
  Sheet,
  Tappable,
  Text,
} from "@/components/ui";
import { hoursLeft } from "@/features/photos/stories";
import { postSeen } from "@/features/feed/feed";
import { openStories } from "@/components/feed/openStories";
import { likeSummary, timeAgo } from "@/features/likes/likes";
import { haptic } from "@/lib/haptics";
import {
  fetchPhotoLikes,
  fetchShowcaseLikes,
  type FeedPet,
  type FeedPost,
} from "@/lib/remote";
import { useFeedStore } from "@/store/feed";
import { toggleLike } from "@/store/likes";
import { useAppStore } from "@/store/useAppStore";
import { themedStyles } from '@/theme';
import { colors, concentricRadius, radius, spacing } from "@/theme";

type Likes = Record<string, { count: number; mine: boolean }>;

/**
 * The photo posts of the feed, like Instagram (Pet Sitter and Owner homes, 07/12/2026): the pet and its owner, the
 * photo (double tap to like), likes. `banner` goes before the post at `bannerAt` (the Pet Sitter's advertising
 * carousel, which moves down as new photos arrive); `clientIds` marks the pets of the Pet Sitter's clients.
 * Since 08/12/2026 the feed holds the stories and showcase photos of the Pet Sitters Pro: each carries the Pro seal,
 * opens their profile and can be liked (`showcase_likes`).
 */
export function FeedPosts({
  posts,
  pets,
  clientIds,
  banner,
  bannerAt,
  hasMore,
  loadingMore,
  onMore,
}: {
  posts: FeedPost[];
  pets: FeedPet[];
  clientIds?: Set<string>;
  banner?: ReactNode;
  bannerAt?: number;
  hasMore?: boolean;
  loadingMore?: boolean;
  onMore?: () => void;
}) {
  const uid = useAppStore((s) => s.sync?.uid);
  const myId = useAppStore((s) => s.mySitter?.id);
  const editor = useShowcaseEditor();
  // My own story or showcase photo: deleted from its post, after a red confirmation (founder's request, 08/12/2026).
  const [toRemove, setToRemove] = useState<FeedPost>();
  const [likes, setLikes] = useState<Likes>({});
  const [error, setError] = useState<string>();
  // The whole photo, loaded only when opened (the feed shows light thumbnails, 07/12/2026).
  const [full, setFull] = useState<string>();
  const lastTap = useRef<{ id: string; at: number }>(undefined);
  const petById = useMemo(() => new Map(pets.map((p) => [p.id, p])), [pets]);
  const isPro = (p: FeedPost) => !!petById.get(p.petId)?.sitter;
  const ids = posts
    .map((p) => `${isPro(p) ? "s" : "p"}:${p.photoId}`)
    .join(",");

  useEffect(() => {
    if (!uid || !ids) return;
    let alive = true;
    const all = ids.split(",");
    const of = (k: string) =>
      all.filter((x) => x.startsWith(`${k}:`)).map((x) => x.slice(2));
    Promise.all([fetchPhotoLikes(of("p")), fetchShowcaseLikes(of("s"))])
      .then(([a, b]) => alive && setLikes(likeSummary([...a, ...b], uid)))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [uid, ids]);

  const like = async (photoId: string, value: boolean) => {
    const before = likes[photoId] ?? { count: 0, mine: false };
    if (before.mine === value) return;
    if (value) haptic("light");
    setLikes((l) => ({
      ...l,
      [photoId]: { count: before.count + (value ? 1 : -1), mine: value },
    }));
    const post = posts.find((p) => p.photoId === photoId);
    const res = await toggleLike(
      photoId,
      value,
      post && isPro(post) ? "showcase" : "pet",
    );
    if (!res.ok) {
      setLikes((l) => ({ ...l, [photoId]: before }));
      setError(res.error);
    }
  };
  const likeBar = (photoId: string, l: { count: number; mine: boolean }) => (
    <View style={styles.bar}>
      <Tappable
        accessibilityRole="button"
        accessibilityLabel={l.mine ? "Je n’aime plus" : "J’aime"}
        onPress={() => void like(photoId, !l.mine)}
        testID={`feed-like-${photoId}`}
      >
        <AnimatedIcon
          name={l.mine ? "mci:heart" : "mci:heart-outline"}
          size={26}
          color={l.mine ? "danger" : "text"}
        />
      </Tappable>
      <Text variant="bodyStrong">
        {l.count === 0
          ? "Soyez le premier à aimer"
          : l.count === 1
            ? "1 j’aime"
            : `${l.count} j’aime`}
      </Text>
    </View>
  );
  const seen = useFeedStore((s) => s.seen);
  // A story post is seen once its stories were opened; a showcase photo once its Pet Sitter's profile was opened
  // from it (its own key, so the story bubble keeps its gold ring).
  const seenKey = (post: FeedPost) =>
    post.photoKind === "story" ? post.petId : `photo:${post.photoId}`;
  const openSitter = (sitterId: string, post?: FeedPost) => {
    if (post && post.photoKind !== "story")
      useFeedStore.getState().markSeen(seenKey(post));
    router.push({ pathname: "/sitter/[id]", params: { id: sitterId } });
  };
  // The photo of a story post opens its stories full screen, like a bubble (Instagram), else the profile.
  const openHead = (post: FeedPost, pet: FeedPet) => {
    if (post.photoKind === "story" && openStories(pet, posts, post.photoId))
      return;
    openSitter(pet.ownerId, post);
  };
  const openPet = (petId: string) => {
    useFeedStore.getState().markSeen(petId);
    router.push({ pathname: "/animal/[id]", params: { id: petId } });
  };

  const at = bannerAt ?? -1;
  return (
    <View style={styles.column} testID="feed-posts">
      {posts.map((post, i) => {
        const pet = petById.get(post.petId);
        if (!pet) return null;
        const l = likes[post.photoId] ?? { count: 0, mine: false };
        return (
          <Fragment key={post.photoId}>
            {i === at ? banner : null}
            {pet.sitter ? (
              <Card style={styles.post} testID={`feed-post-${post.photoId}`}>
                <Tappable
                  accessibilityRole="button"
                  accessibilityLabel={pet.name}
                  onPress={() => openHead(post, pet)}
                  style={styles.postHead}
                  testID={`feed-head-${post.photoId}`}
                >
                  {/* Gold ring while the post is still to see, grey once seen (founder's request, 10/12/2026). */}
                  <View
                    style={[
                      styles.ring,
                      postSeen(seen[seenKey(post)], post.createdAt)
                        ? styles.ringSeen
                        : styles.ringNew,
                    ]}
                    testID={`feed-ring-${postSeen(seen[seenKey(post)], post.createdAt) ? "seen" : "new"}-${post.photoId}`}
                  >
                    {pet.avatarUri ? (
                      <Image
                        source={{ uri: pet.avatarUri }}
                        style={styles.ringImg}
                        contentFit="cover"
                      />
                    ) : (
                      <View style={[styles.ringImg, styles.noImg]} />
                    )}
                  </View>
                  <View style={styles.flex}>
                    <View style={styles.nameRow}>
                      <ProBadge compact />
                      <Text variant="bodyStrong" raw>
                        {pet.ownerHandle ? `@${pet.ownerHandle}` : pet.name}
                      </Text>
                    </View>
                    <View style={styles.nameRow}>
                      <Text variant="caption" color="textMuted" raw>
                        Pet Sitter Plus ·
                      </Text>
                      <Text variant="caption" color="textMuted">
                        {timeAgo(post.createdAt)}
                      </Text>
                    </View>
                  </View>
                </Tappable>
                {pet.ownerId === myId ? (
                  <Tappable
                    accessibilityRole="button"
                    accessibilityLabel="Supprimer"
                    onPress={() => setToRemove(post)}
                    style={styles.remove}
                    testID={`feed-delete-${post.photoId}`}
                  >
                    <Icon name="trash-2" size={18} color="danger" />
                  </Tappable>
                ) : null}
                {post.photoKind === "story" && post.expiresAt ? (
                  <View
                    style={[styles.storyChip, styles.kindChip]}
                    testID={`feed-story-badge-${post.photoId}`}
                  >
                    <Icon name="clock" size={12} color="accentStrong" />
                    <Text
                      variant="caption"
                      color="accentStrong"
                      style={styles.bold}
                    >
                      {`Story · encore ${hoursLeft(post.expiresAt)} h`}
                    </Text>
                  </View>
                ) : (
                  <View style={[styles.client, styles.kindChip]}>
                    <Text variant="caption" color="primary" style={styles.bold}>
                      Nouvelle photo de la vitrine
                    </Text>
                  </View>
                )}
                <Tappable
                  accessibilityRole="imagebutton"
                  accessibilityLabel="Toucher deux fois pour aimer"
                  onPress={() => {
                    const now = Date.now();
                    if (
                      lastTap.current?.id === post.photoId &&
                      now - lastTap.current.at < 350
                    )
                      void like(post.photoId, true);
                    lastTap.current = { id: post.photoId, at: now };
                  }}
                >
                  <RevealImage
                    source={{ uri: post.uri }}
                    style={styles.photo}
                    contentFit="cover"
                  />
                </Tappable>
                {likeBar(post.photoId, l)}
                {post.caption ? (
                  <Text
                    variant="callout"
                    raw
                    testID={`feed-caption-${post.photoId}`}
                  >
                    <Text variant="callout" raw style={styles.bold}>
                      {pet.ownerHandle ? `@${pet.ownerHandle} ` : `${pet.name} `}
                    </Text>
                    {post.caption}
                  </Text>
                ) : null}
                <Button
                  label="Voir le profil"
                  variant="secondary"
                  size="sm"
                  icon="user"
                  onPress={() => openSitter(pet.ownerId, post)}
                  testID={`feed-sitter-${post.photoId}`}
                />
              </Card>
            ) : (
              <Card style={styles.post} testID={`feed-post-${post.photoId}`}>
                <Tappable
                  accessibilityRole="button"
                  accessibilityLabel={pet.name}
                  onPress={() => openPet(pet.id)}
                  style={styles.postHead}
                >
                  <ClubSkin
                    size={38}
                    member={!!pet.club}
                    testID={`feed-club-${post.photoId}`}
                  >
                    {pet.avatarUri ? (
                      <Image
                        source={{ uri: pet.avatarUri }}
                        style={styles.avatar}
                        contentFit="cover"
                      />
                    ) : (
                      <View style={[styles.avatar, styles.noImg]} />
                    )}
                  </ClubSkin>
                  <View style={styles.flex}>
                    <Text variant="bodyStrong" raw>
                      {pet.name}
                    </Text>
                    <Text variant="caption" color="textMuted" raw>
                      {[
                        pet.ownerHandle ? `@${pet.ownerHandle}` : "",
                        timeAgo(post.createdAt),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </Text>
                  </View>
                  {clientIds?.has(pet.ownerId) ? (
                    <View style={styles.client}>
                      <Text
                        variant="caption"
                        color="primary"
                        style={styles.bold}
                      >
                        Votre client
                      </Text>
                    </View>
                  ) : null}
                </Tappable>
                {post.photoKind === "story" && post.expiresAt ? (
                  <View
                    style={[styles.storyChip, styles.kindChip]}
                    testID={`feed-story-badge-${post.photoId}`}
                  >
                    <Icon name="clock" size={12} color="accentStrong" />
                    <Text
                      variant="caption"
                      color="accentStrong"
                      style={styles.bold}
                    >
                      {`Story · encore ${hoursLeft(post.expiresAt)} h`}
                    </Text>
                  </View>
                ) : post.photoKind === "profile" ? (
                  <View style={[styles.client, styles.kindChip]}>
                    <Text variant="caption" color="primary" style={styles.bold}>
                      Nouvelle photo du profil
                    </Text>
                  </View>
                ) : null}
                <View>
                  <Tappable
                    accessibilityRole="imagebutton"
                    accessibilityLabel="Toucher deux fois pour aimer"
                    onPress={() => {
                      const now = Date.now();
                      if (
                        lastTap.current?.id === post.photoId &&
                        now - lastTap.current.at < 350
                      )
                        void like(post.photoId, true);
                      lastTap.current = { id: post.photoId, at: now };
                    }}
                  >
                    <RevealImage
                      source={{ uri: post.uri }}
                      style={styles.photo}
                      contentFit="cover"
                    />
                  </Tappable>
                  <Tappable
                    accessibilityRole="button"
                    accessibilityLabel="Voir la photo entière"
                    onPress={() => setFull(post.fullUri ?? post.uri)}
                    style={styles.expand}
                    testID={`feed-full-${post.photoId}`}
                  >
                    <Icon name="maximize-2" size={16} color="textInverse" />
                  </Tappable>
                </View>
                {likeBar(post.photoId, l)}
                {post.caption ? (
                  <Text variant="callout" raw>
                    {post.caption}
                  </Text>
                ) : null}
              </Card>
            )}
          </Fragment>
        );
      })}
      {posts.length > 0 && at >= posts.length ? banner : null}
      {hasMore && onMore ? (
        <Button
          label="Voir plus de photos"
          variant="secondary"
          icon="chevron-down"
          loading={loadingMore}
          onPress={onMore}
          testID="feed-more"
        />
      ) : null}
      {error ? (
        <Text variant="caption" color="danger">
          {error}
        </Text>
      ) : null}
      <ConfirmSheet
        visible={!!toRemove}
        title={toRemove?.photoKind === "story" ? "Supprimer cette story ?" : "Retirer cette photo ?"}
        message={
          toRemove?.photoKind === "story"
            ? "Elle disparaît tout de suite du fil, avec ses j’aime et ses commentaires."
            : "Elle disparaît de votre vitrine et de votre profil public."
        }
        confirmLabel={toRemove?.photoKind === "story" ? "Supprimer" : "Retirer"}
        destructive
        onConfirm={() => {
          if (toRemove) void editor.remove({ id: toRemove.photoId });
        }}
        onClose={() => setToRemove(undefined)}
      />
      {editor.error ? (
        <Text variant="caption" color="danger">
          {editor.error}
        </Text>
      ) : null}
      <Sheet visible={!!full} onClose={() => setFull(undefined)} title="Photo">
        {full ? (
          <Image
            source={{ uri: full }}
            style={styles.fullPhoto}
            contentFit="contain"
            testID="feed-full-photo"
          />
        ) : null}
      </Sheet>
    </View>
  );
}

const styles = themedStyles(() => ({
  // A readable column on a computer, like Instagram on the web.
  column: {
    gap: spacing.md,
    width: "100%",
    maxWidth: 600,
    alignSelf: "center",
  },
  flex: { flex: 1 },
  bold: { fontWeight: "700" },
  noImg: {
    backgroundColor: colors.surfaceMuted,
    alignItems: "center",
    justifyContent: "center",
  },
  post: { gap: spacing.sm },
  postHead: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  remove: { position: "absolute", right: spacing.md, top: spacing.md },
  avatar: { width: 38, height: 38, borderRadius: radius.pill },
  ring: { width: 46, height: 46, borderRadius: radius.pill, padding: 2 },
  ringNew: { backgroundColor: colors.accent },
  ringSeen: { backgroundColor: colors.border },
  ringImg: {
    width: "100%",
    height: "100%",
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.surface,
  },
  client: {
    backgroundColor: colors.brandSurface,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  photo: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: concentricRadius(radius.lg, spacing.lg),
    backgroundColor: colors.surfaceMuted,
  },
  kindChip: { alignSelf: "flex-start" },
  storyChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: colors.accentSoft,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  expand: {
    position: "absolute",
    right: spacing.sm,
    top: spacing.sm,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.scrim,
    alignItems: "center",
    justifyContent: "center",
  },
  fullPhoto: { width: "100%", aspectRatio: 1 },
  bar: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  nameRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
}));

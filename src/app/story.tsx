import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ProBadge } from '@/components/pro/ProBadge';
import { useShowcaseEditor } from '@/components/showcase/useShowcase';
import { AnimatedIcon, Button, ConfirmSheet, Icon, Input, Sheet, Tappable, Text } from '@/components/ui';
import { isClubActive } from '@/features/club/club';
import { likeSummary, timeAgo } from '@/features/likes/likes';
import { CONTACT_MESSAGE, hasContact } from '@/features/moderation/contact';
import { hoursLeft } from '@/features/photos/stories';
import { cleanText } from '@/features/security/sanitize';
import { haptic } from '@/lib/haptics';
import { addStoryComment, deleteStoryComment, fetchShowcaseLikes, fetchStoryCommentCounts, fetchStoryComments, type StoryComment } from '@/lib/remote';
import { isSupabaseConfigured } from '@/lib/supabase';
import { toggleLike } from '@/store/likes';
import { useStoryStore } from '@/store/stories';
import { useAppStore } from '@/store/useAppStore';
import { colors, layout, radius, spacing, themedStyles } from '@/theme';

/** How long a story shows before the next one (like Instagram). */
/** The native driver runs these animations off the JS thread on the iPhone (the web has none). */
const NATIVE_DRIVER = Platform.OS !== 'web';
const STORY_MS = 6000;

/** A comment kept on this device in the demo (no server). */
const demoComment = (me: { id: string; handle: string; photoUri?: string }, body: string): StoryComment => ({
  id: `sc_${Date.now().toString(36)}`,
  authorId: me.id,
  handle: me.handle,
  avatarUri: me.photoUri,
  body,
  createdAt: new Date().toISOString(),
});

/**
 * A Pet Sitter Pro's stories full screen (founder's requests of 08/12/2026, mock-up approved the same day): a bubble or a
 * story post opens it, like Instagram. Touch the right or left of the photo for the next or previous story, swipe down
 * or « ✕ » to close. Everyone who sees the story reads its comments; Pet Sitters and Owner Club members write them,
 * never an e-mail or a phone number (checked here and by the server). The author sees the counts, deletes the story
 * and any comment; each member deletes their own.
 */
export default function StoryViewer() {
  const viewer = useStoryStore((s) => s.viewer);
  const removed = useStoryStore((s) => s.removed);
  const demoComments = useStoryStore((s) => s.demoComments);
  const uid = useAppStore((s) => s.sync?.uid);
  const role = useAppStore((s) => s.role);
  const me = useAppStore((s) => (s.role === 'sitter' ? s.mySitter : s.owner));
  const club = useAppStore((s) => isClubActive(s.owner));
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const editor = useShowcaseEditor();
  const live = isSupabaseConfigured && !!uid;

  const stories = (viewer?.stories ?? []).filter((s) => !removed.includes(s.photoId));
  const [index, setIndex] = useState(viewer?.start ?? 0);
  const i = Math.min(index, Math.max(stories.length - 1, 0));
  const story = stories[i];
  const mine = !!viewer && !!me && viewer.sitterId === me.id;
  const canComment = role === 'sitter' || club;

  const [likes, setLikes] = useState<Record<string, { count: number; mine: boolean }>>({});
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string>();
  const [sending, setSending] = useState(false);
  const [confirmStory, setConfirmStory] = useState(false);
  const [typing, setTyping] = useState(false);
  const paused = commentsOpen || confirmStory || typing;

  // Likes and comment counts of all the stories, read once when the viewer opens.
  const ids = stories.map((s) => s.photoId).join(',');
  useEffect(() => {
    if (!live || !ids) return;
    let alive = true;
    const list = ids.split(',');
    Promise.all([fetchShowcaseLikes(list), fetchStoryCommentCounts(list)])
      .then(([l, c]) => {
        if (!alive) return;
        setLikes(likeSummary(l, uid!));
        setCounts(c);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [live, ids, uid]);

  // The comments of the open story, read when the sheet opens (in the demo: those written on this device).
  const storyId = story?.photoId;
  const [loaded, setLoaded] = useState<{ id: string; list: StoryComment[] }>();
  const comments = !storyId ? undefined : live ? (loaded?.id === storyId ? loaded.list : undefined) : (demoComments[storyId] ?? []);
  const setComments = (list: StoryComment[]) => {
    if (!storyId) return;
    if (live) setLoaded({ id: storyId, list });
    else useStoryStore.getState().setDemoComments(storyId, list);
  };
  useEffect(() => {
    if (!commentsOpen || !storyId || !live) return;
    let alive = true;
    fetchStoryComments(storyId)
      .then((c) => {
        if (!alive) return;
        setLoaded({ id: storyId, list: c });
        setCounts((n) => ({ ...n, [storyId]: c.length }));
      })
      .catch(() => alive && setError('Les commentaires n’ont pas pu être chargés.'));
    return () => {
      alive = false;
    };
  }, [commentsOpen, storyId, live]);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const next = () => (i + 1 < stories.length ? setIndex(i + 1) : close());
  const prev = () => setIndex(Math.max(0, i - 1));

  // The progress of the open story: runs for 6 s, pauses while a sheet or the keyboard is open, then goes on.
  const [progress] = useState(() => new Animated.Value(0));
  const nextRef = useRef(next);
  useEffect(() => {
    nextRef.current = next;
  });
  useEffect(() => {
    progress.setValue(0);
  }, [storyId, progress]);
  useEffect(() => {
    if (!storyId || paused) return;
    let done = false;
    progress.stopAnimation((v) => {
      Animated.timing(progress, { toValue: 1, duration: STORY_MS * (1 - v), easing: Easing.linear, useNativeDriver: NATIVE_DRIVER }).start(({ finished }) => {
        if (finished && !done) nextRef.current();
      });
    });
    return () => {
      done = true;
      progress.stopAnimation();
    };
  }, [storyId, paused, progress]);

  // Touch: left third → previous, the rest → next; a swipe down closes. Motion rule 8: pulled down, the story follows
  // the finger, then a spring that keeps the finger's speed takes it out (closes) or back. "Reduce motion": no spring.
  const [width, setWidth] = useState(1);
  const reduced = useReducedMotion();
  const [dragY] = useState(() => new Animated.Value(0));
  const pan = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderGrant: () => dragY.stopAnimation(),
    onPanResponderMove: (_, g) => {
      if (g.dy > 0 && Math.abs(g.dy) > Math.abs(g.dx)) dragY.setValue(g.dy);
    },
    onPanResponderRelease: (e, g) => {
      if (g.dy > 80 && Math.abs(g.dy) > Math.abs(g.dx)) {
        if (reduced) return close();
        return Animated.spring(dragY, { toValue: height, velocity: g.vy, overshootClamping: true, useNativeDriver: NATIVE_DRIVER }).start(() => close());
      }
      if (reduced) dragY.setValue(0);
      else Animated.spring(dragY, { toValue: 0, velocity: g.vy, damping: 20, stiffness: 240, mass: 1, useNativeDriver: NATIVE_DRIVER }).start();
      if (Math.abs(g.dx) < 12 && Math.abs(g.dy) < 12) {
        if (e.nativeEvent.locationX < width / 3) prev();
        else next();
      }
    },
  });

  if (!viewer || !story) {
    return (
      <View style={[styles.root, styles.center]} testID="story-viewer-empty">
        <Text variant="body" color="textInverse">
          Cette story n’est plus en ligne.
        </Text>
        <Button label="Fermer" variant="secondary" fullWidth={false} onPress={close} />
      </View>
    );
  }

  const l = likes[story.photoId] ?? { count: 0, mine: false };
  const like = async (value: boolean) => {
    if (l.mine === value) return;
    if (value) haptic('light');
    setLikes((x) => ({ ...x, [story.photoId]: { count: l.count + (value ? 1 : -1), mine: value } }));
    const res = await toggleLike(story.photoId, value, 'showcase');
    if (!res.ok) {
      setLikes((x) => ({ ...x, [story.photoId]: l }));
      setError(res.error);
    }
  };

  const send = async () => {
    const body = cleanText(draft).trim();
    if (!body || !me) return;
    // The check runs before anything leaves the device (the server checks again).
    if (hasContact(body)) return setError(CONTACT_MESSAGE);
    setError(undefined);
    setSending(true);
    try {
      const c: StoryComment = live
        ? { ...(await addStoryComment(uid!, story.photoId, body)), handle: me.handle, avatarUri: me.photoUri }
        : demoComment(me, body);
      setComments([...(comments ?? []), c]);
      setCounts((n) => ({ ...n, [story.photoId]: (n[story.photoId] ?? 0) + 1 }));
      setDraft('');
      setCommentsOpen(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSending(false);
    }
  };

  const removeComment = async (c: StoryComment) => {
    const before = comments ?? [];
    const list = before.filter((x) => x.id !== c.id);
    setComments(list);
    setCounts((n) => ({ ...n, [story.photoId]: Math.max(0, (n[story.photoId] ?? 1) - 1) }));
    if (!live) return;
    try {
      await deleteStoryComment(c.id);
    } catch (e) {
      setComments(before);
      setCounts((n) => ({ ...n, [story.photoId]: before.length }));
      setError((e as Error).message);
    }
  };

  const removeStory = async () => {
    const ok = await editor.remove({ id: story.photoId });
    if (ok && stories.length <= 1) close();
  };

  const count = counts[story.photoId] ?? (live ? 0 : (demoComments[story.photoId]?.length ?? 0));
  const name = viewer.handle ? `@${viewer.handle}` : viewer.name;
  const inputBar = (
    <View style={styles.inputRow}>
      <View style={styles.flex}>
        <Input
          value={draft}
          onChangeText={(t) => {
            setDraft(t);
            if (error) setError(undefined);
          }}
          placeholder="Envoyer un commentaire…"
          maxLength={500}
          onFocus={() => setTyping(true)}
          onBlur={() => setTyping(false)}
          onSubmitEditing={() => void send()}
          returnKeyType="send"
          testID="story-comment-input"
        />
      </View>
      <Button label="Envoyer" size="sm" fullWidth={false} icon="send" loading={sending} disabled={!draft.trim()} onPress={() => void send()} testID="story-comment-send" />
    </View>
  );

  return (
    <Animated.View style={[styles.root, { transform: [{ translateY: dragY }] }]} testID="story-viewer">
      <View
        style={StyleSheet.absoluteFill}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        {...pan.panHandlers}
        testID="story-touch">
        <Image source={{ uri: story.uri }} style={styles.image} contentFit="contain" accessibilityLabel={story.caption ?? `Story de ${name}`} testID={`story-photo-${story.photoId}`} />
      </View>

      <View style={[styles.top, { paddingTop: insets.top + spacing.sm }]} pointerEvents="box-none">
        <View style={styles.bars}>
          {stories.map((s, k) => (
            <View key={s.photoId} style={styles.bar}>
              {k < i ? <View style={[styles.barFill, styles.full]} /> : k === i ? <Animated.View style={[styles.barFill, styles.full, styles.barGrow, { transform: [{ scaleX: progress }] }]} /> : null}
            </View>
          ))}
        </View>
        <View style={styles.head}>
          {viewer.avatarUri ? <Image source={{ uri: viewer.avatarUri }} style={styles.avatar} contentFit="cover" /> : <View style={[styles.avatar, styles.noImg]} />}
          <View style={styles.flex}>
            <View style={styles.nameRow}>
              <ProBadge compact />
              <Text variant="bodyStrong" color="textInverse" raw numberOfLines={1}>
                {name}
              </Text>
            </View>
            <Text variant="caption" color="textInverse" testID="story-time">
              {mine && story.expiresAt ? `Ma story · encore ${hoursLeft(story.expiresAt)} h` : timeAgo(story.createdAt)}
            </Text>
          </View>
          <Tappable accessibilityRole="button" accessibilityLabel="Fermer" hitSlop={layout.hitSlop} onPress={close} testID="story-close">
            <Icon name="x" size={28} color="textInverse" />
          </Tappable>
        </View>
      </View>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + spacing.md }]}>
        {story.caption ? (
          // The Pet Sitter's description (10/12/2026), on a dark veil so it reads on any photo.
          <View style={styles.caption}>
            <Text variant="bodyStrong" color="textInverse" raw testID="story-caption">
              {story.caption}
            </Text>
          </View>
        ) : null}
        {mine ? (
          <View style={styles.row}>
            <Tappable accessibilityRole="button" onPress={() => setCommentsOpen(true)} style={styles.pill} testID="story-stats">
              <Icon name="message-circle" size={16} color="textInverse" />
              <Text variant="callout" color="textInverse">
                {count === 1 ? '1 commentaire' : `${count} commentaires`}
              </Text>
              <Icon name="mci:heart" size={16} color="danger" />
              <Text variant="callout" color="textInverse" raw>
                {String(l.count)}
              </Text>
            </Tappable>
            <Tappable accessibilityRole="button" onPress={() => setConfirmStory(true)} style={[styles.pill, styles.dangerPill]} testID="story-delete">
              <Icon name="trash-2" size={16} color="textInverse" />
              <Text variant="callout" color="textInverse">
                Supprimer
              </Text>
            </Tappable>
          </View>
        ) : (
          <>
            <View style={styles.row}>
              <Tappable accessibilityRole="button" onPress={() => setCommentsOpen(true)} style={styles.flex} testID="story-comments-link">
                <Text variant="callout" color="textInverse">
                  {count === 0 ? 'Commentaires' : count === 1 ? 'Voir le commentaire' : `Voir les ${count} commentaires`}
                </Text>
              </Tappable>
              <Button label="Voir le profil" variant="secondary" size="sm" fullWidth={false} icon="user" onPress={() => router.push({ pathname: '/sitter/[id]', params: { id: viewer.sitterId } })} testID="story-profile" />
            </View>
            <View style={styles.row}>
              {canComment ? (
                <View style={styles.flex}>{inputBar}</View>
              ) : (
                <Tappable accessibilityRole="button" onPress={() => router.push('/owner-club')} style={[styles.pill, styles.flex]} testID="story-club">
                  <Icon name="mci:crown" size={16} color="accent" />
                  <Text variant="callout" color="textInverse">
                    Rejoignez l’Owner Club pour commenter
                  </Text>
                </Tappable>
              )}
              <Tappable accessibilityRole="button" accessibilityLabel={l.mine ? 'Je n’aime plus' : 'J’aime'} onPress={() => void like(!l.mine)} testID="story-like">
                <AnimatedIcon name={l.mine ? 'mci:heart' : 'mci:heart-outline'} size={30} color={l.mine ? 'danger' : 'textInverse'} />
              </Tappable>
            </View>
          </>
        )}
        {error && !commentsOpen ? (
          <Text variant="callout" color="danger" style={styles.error} testID="story-error">
            {error}
          </Text>
        ) : null}
      </View>

      <Sheet visible={commentsOpen} onClose={() => setCommentsOpen(false)} title="Commentaires">
        <ScrollView style={{ maxHeight: height * 0.45 }} contentContainerStyle={styles.list} testID="story-comments">
          {!comments ? (
            <Text variant="callout" color="textMuted">
              Chargement…
            </Text>
          ) : comments.length === 0 ? (
            <Text variant="callout" color="textMuted">
              Aucun commentaire pour l’instant.
            </Text>
          ) : (
            comments.map((c) => (
              <View key={c.id} style={styles.comment} testID={`story-comment-${c.id}`}>
                {c.avatarUri ? <Image source={{ uri: c.avatarUri }} style={styles.small} contentFit="cover" /> : <View style={[styles.small, styles.noImg]} />}
                <View style={styles.flex}>
                  <Text variant="caption" color="textMuted" raw>
                    {`${c.handle ? `@${c.handle}` : ''}`}
                  </Text>
                  <Text variant="callout" raw>
                    {c.body}
                  </Text>
                  <Text variant="caption" color="textMuted">
                    {timeAgo(c.createdAt)}
                  </Text>
                </View>
                {mine || c.authorId === (live ? uid : me?.id) ? (
                  <Tappable accessibilityRole="button" accessibilityLabel="Supprimer le commentaire" onPress={() => void removeComment(c)} testID={`story-comment-delete-${c.id}`}>
                    <Text variant="caption" color="danger">
                      Supprimer
                    </Text>
                  </Tappable>
                ) : null}
              </View>
            ))
          )}
        </ScrollView>
        {canComment ? (
          inputBar
        ) : (
          <Button label="Rejoindre l’Owner Club pour commenter" variant="secondary" icon="mci:crown" onPress={() => {
            setCommentsOpen(false);
            router.push('/owner-club');
          }} />
        )}
        {error ? (
          <Text variant="callout" color="danger" testID="story-sheet-error">
            {error}
          </Text>
        ) : null}
      </Sheet>

      <ConfirmSheet
        visible={confirmStory}
        title="Supprimer cette story ?"
        message="Elle disparaît tout de suite du fil, avec ses j’aime et ses commentaires."
        confirmLabel="Supprimer"
        destructive
        onConfirm={() => void removeStory()}
        onClose={() => setConfirmStory(false)}
      />
    </Animated.View>
  );
}

const styles = themedStyles(() => ({
  root: { flex: 1, backgroundColor: colors.overlay },
  center: { alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  image: { width: '100%', height: '100%' },
  top: { position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: spacing.md, gap: spacing.sm },
  bars: { flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 3, borderRadius: 2, backgroundColor: colors.storyTrack, overflow: 'hidden' },
  barFill: { height: '100%', backgroundColor: colors.textInverse },
  // Motion rule 5: the running bar grows by scale from its left edge, never by width.
  barGrow: { transformOrigin: 'left' },
  full: { width: '100%' },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  avatar: { width: 36, height: 36, borderRadius: radius.pill },
  small: { width: 32, height: 32, borderRadius: radius.pill },
  noImg: { backgroundColor: colors.surfaceMuted },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  flex: { flex: 1 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: spacing.md, gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  pill: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, backgroundColor: colors.scrim, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  dangerPill: { backgroundColor: colors.danger },
  caption: { alignSelf: 'flex-start', backgroundColor: colors.scrim, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  error: { backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.sm },
  list: { gap: spacing.md, paddingBottom: spacing.sm },
  comment: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
}));

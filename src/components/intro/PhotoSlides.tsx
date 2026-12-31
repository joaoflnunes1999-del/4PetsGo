import { Image } from 'expo-image';
import { useEffect, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';

import { Glass, Icon, Tappable, Text } from '@/components/ui';
import { APPEAR_FROM_SCALE } from '@/features/motion/appear';
import { chapterProgress, FRAME_BORDER } from '@/features/intro/layout';
import { tr, useLanguage, useT } from '@/i18n';
import { colors, glass, radius, shadow, spacing, themedStyles } from '@/theme';

import { step as window } from './timeline';

/**
 * Showcase pages before sign-in: one felt story in five pages (founder's choice of 22/12/2026, replaces the nine
 * chapters of 21/12/2026) with one owner (« Thomas »), one Pet Sitter (« Camille », green 4PetsGo vest) and the same
 * golden retriever (« Hiky »). Each page: the whole illustration in a frame, a title with its end highlighted and one
 * line. The search page also shows Camille's card, as the app shows it.
 */

export type SlideKey = 'home' | 'leaving' | 'search' | 'walk' | 'choose';

export type Slide = {
  key: SlideKey;
  /** Name of the chapter in the ring capsule. */
  chapter: string;
  photo: number;
  /** Description of the illustration for VoiceOver. */
  alt: string;
  title: string;
  mark: string;
  lead?: string;
};

/** Frame at scale 1, in points (border not included): the illustrations' own 2:3, so nothing is cropped. */
export const FRAME = { w: 270, h: 405 };
const ALT = 'Illustration en feutrine : ';

export const SLIDES: Slide[] = [
  {
    key: 'home',
    chapter: 'Rencontre',
    photo: require('@/assets/images/intro/home.jpg'),
    alt: `${ALT}Thomas et Camille, la Pet Sitter en gilet 4PetsGo, font connaissance, le golden retriever entre eux`,
    title: 'Quelqu’un de confiance',
    mark: 'pour votre animal',
    lead: 'Profil détaillé et avis des propriétaires.',
  },
  {
    key: 'leaving',
    chapter: 'Départ',
    photo: require('@/assets/images/intro/leaving.jpg'),
    alt: `${ALT}le golden retriever triste couché sur le tapis, Thomas part avec sa valise`,
    title: 'Vous partez…',
    mark: 'et lui\u00a0?',
    lead: 'Pensions complètes, proches pas libres, aucune nouvelle.',
  },
  {
    key: 'search',
    chapter: 'Recherche',
    photo: require('@/assets/images/intro/search.jpg'),
    alt: `${ALT}Thomas cherche un Pet Sitter sur son téléphone, son golden retriever à côté de lui`,
    title: 'Votre Pet Sitter',
    mark: 'en quelques minutes',
    lead: 'Une demande, plusieurs Pet Sitters. Vous choisissez.',
  },
  {
    key: 'walk',
    chapter: 'Promenade',
    photo: require('@/assets/images/intro/walk.jpg'),
    alt: `${ALT}Camille, en gilet 4PetsGo, promène le golden retriever`,
    title: 'Il est',
    mark: 'entre de bonnes mains',
    lead: 'Photos et récit de la première nuit, dans votre chat.',
  },
  {
    key: 'choose',
    chapter: 'Retrouvailles',
    photo: require('@/assets/images/intro/reunion.jpg'),
    alt: `${ALT}Thomas, de retour de vacances, rit pendant que son golden retriever lui lèche la joue`,
    title: 'Et vous revenez',
    mark: 'l’esprit tranquille',
  },
];

const FRAME_RADIUS = 30;
const CAMILLE = require('@/assets/images/intro/camille.jpg');

/**
 * Plays once each time the page comes into view: 0 → 1. Motion rule 10: with « Réduire les animations », everything
 * is shown at once.
 */
export function useSlideReveal(active: boolean) {
  const reduced = useReducedMotion();
  const t = useSharedValue(active ? 1 : 0);
  useEffect(() => {
    if (!active) return;
    t.set(0);
    t.set(reduced ? 1 : withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) }));
  }, [active, reduced, t]);
  return t;
}

/** One block of the page: rises 10 pt and fades in, after the ones before it. */
function Rise({ t, index, children, style }: { t: SharedValue<number>; index: number; children: ReactNode; style?: object }) {
  const anim = useAnimatedStyle(() => {
    const p = window(t.value, 0.08 * index, 0.08 * index + 0.5);
    return { opacity: p, transform: [{ translateY: (1 - p) * 10 }] };
  });
  return <Animated.View style={[style, anim]}>{children}</Animated.View>;
}

/** The app window laid on a frame appears like every window of the app (motion rule 1): from 0.96 and transparent. */
function Appear({ t, children, style }: { t: SharedValue<number>; children: ReactNode; style?: object }) {
  const anim = useAnimatedStyle(() => {
    const p = window(t.value, 0.15, 0.6);
    return { opacity: p, transform: [{ scale: APPEAR_FROM_SCALE + (1 - APPEAR_FROM_SCALE) * p }] };
  });
  return (
    <Animated.View style={[style, anim]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {children}
    </Animated.View>
  );
}

/**
 * The framed illustration at `scale`: a slow push-in while the page is shown (still with reduced motion), and
 * Camille's card over the search page.
 */
export function SlideFrame({ slide, active, scale, t }: { slide: Slide; active: boolean; scale: number; t: SharedValue<number> }) {
  const tt = useT();
  const reduced = useReducedMotion();
  const zoom = useSharedValue(1);
  useEffect(() => {
    zoom.set(1);
    if (active && !reduced) zoom.set(withTiming(1.06, { duration: 9000, easing: Easing.out(Easing.quad) }));
  }, [active, reduced, zoom]);
  const zoomStyle = useAnimatedStyle(() => ({ transform: [{ scale: zoom.value }] }));
  const w = Math.round(FRAME.w * scale);
  const h = Math.round(FRAME.h * scale);
  return (
    <View style={{ width: w, height: h }}>
      <View style={styles.frame} accessible accessibilityRole="image" accessibilityLabel={tt(slide.alt)}>
        <Animated.View style={[styles.fill, zoomStyle]}>
          <Image source={slide.photo} style={styles.fill} contentFit="cover" />
        </Animated.View>
      </View>
      {slide.key === 'search' ? (
        <Appear t={t} style={[styles.overlay, styles.findCard]}>
          <FindCard />
        </Appear>
      ) : null}
    </View>
  );
}

/** Camille's card as the owner finds it in the search. */
function FindCard() {
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Image source={CAMILLE} style={styles.avatar} />
        <View>
          <Text variant="label" style={styles.strong} raw>
            Camille
          </Text>
          <Text variant="caption" style={styles.verified}>
            Pet Sitter près de chez vous
          </Text>
        </View>
      </View>
      <View style={styles.cardButton}>
        <Text variant="label" style={styles.cardButtonText}>
          Envoyer ma demande
        </Text>
      </View>
    </View>
  );
}

/**
 * Chapter capsule: a ring that fills with the scroll (n / 5), the chapter's name and « n/5 ». The ring is two
 * half-clips that each turn a half-ring (no SVG needed).
 */
export function ChapterRing({ x, pageWidth, page }: { x: SharedValue<number>; pageWidth: number; page: number }) {
  const t = useT();
  const count = SLIDES.length;
  const right = useAnimatedStyle(() => {
    const a = 360 * chapterProgress(x.value, pageWidth, count);
    return { transform: [{ rotate: `${225 + Math.min(a, 180)}deg` }] };
  });
  const left = useAnimatedStyle(() => {
    const a = 360 * chapterProgress(x.value, pageWidth, count);
    return { transform: [{ rotate: `${45 + Math.max(a - 180, 0)}deg` }] };
  });
  const name = SLIDES[page]?.chapter ?? '';
  return (
    <View style={styles.capsule} accessible accessibilityRole="text" accessibilityLabel={t(`Chapitre ${page + 1} sur ${count} : ${t(name)}`)} testID="intro-chapter">
      <Glass radius={radius.pill} />
      <View style={styles.ring}>
        <View style={styles.ringTrack} />
        <View style={[styles.half, styles.halfRight]}>
          <Animated.View style={[styles.arc, styles.arcInRight, right]} />
        </View>
        <View style={[styles.half, styles.halfLeft]}>
          <Animated.View style={[styles.arc, left]} />
        </View>
      </View>
      <Text variant="label" style={styles.chapter}>
        {name}
      </Text>
      <View style={styles.divider} />
      <Text variant="label" color="textMuted" style={styles.count} raw>
        {`${page + 1}/${count}`}
      </Text>
    </View>
  );
}

/** Title (end highlighted, as on the site), then one line. */
export function SlideBody({ slide, t, wide, children }: { slide: Slide; t: SharedValue<number>; wide: boolean; children?: ReactNode }) {
  const language = useLanguage();
  const title = wide ? styles.titleWide : styles.title;
  return (
    <View style={styles.body}>
      <Text variant="displayL" accessibilityRole="header" style={title} raw>
        {tr(slide.title, language)}{' '}
        <Text variant="displayL" style={[title, styles.mark]} raw>
          {tr(slide.mark, language)}
        </Text>
      </Text>
      {slide.lead ? (
        <Rise t={t} index={1}>
          <Text variant="callout" color="textMuted" style={wide ? styles.leadWide : styles.lead}>
            {slide.lead}
          </Text>
        </Rise>
      ) : null}
      {children}
    </View>
  );
}

/** Last page: the two ways in, then sign-in. */
export function RoleChoice({ t, onOwner, onSitter, onSignIn }: { t: SharedValue<number>; onOwner: () => void; onSitter: () => void; onSignIn: () => void }) {
  return (
    <View style={styles.roles}>
      <Rise t={t} index={0}>
        <Tappable accessibilityRole="button" onPress={onOwner} style={styles.role} testID="intro-role-owner">
          <View style={styles.roleIcon}>
            <Icon name="paw" size={20} color="action" />
          </View>
          <View style={styles.flex}>
            <Text variant="title">J’ai un animal</Text>
            <Text variant="caption" color="textMuted">
              Trouver un Pet Sitter près de chez moi
            </Text>
          </View>
          <Icon name="chevron-right" color="textSubtle" />
        </Tappable>
      </Rise>
      <Rise t={t} index={1}>
        <Tappable accessibilityRole="button" onPress={onSitter} style={styles.role} testID="intro-role-sitter">
          <View style={[styles.roleIcon, styles.roleIconGold]}>
            <Icon name="home" size={20} color="accentStrong" />
          </View>
          <View style={styles.flex}>
            <Text variant="title">Je suis Pet Sitter</Text>
            <Text variant="caption" color="textMuted">
              Inscription gratuite · paiement garanti
            </Text>
          </View>
          <Icon name="chevron-right" color="textSubtle" />
        </Tappable>
      </Rise>
      <Tappable accessibilityRole="button" onPress={onSignIn} style={styles.signIn} testID="intro-sign-in">
        <Text variant="callout" color="textMuted">
          Déjà un compte ?
        </Text>
        <Text variant="callout" style={styles.signInLink}>
          Me connecter
        </Text>
      </Tappable>
    </View>
  );
}

const CARD_RADIUS = 20;
const CARD_PAD = 10;
const RING = 24;
const RING_STROKE = 3;

const styles = themedStyles(() => ({
  flex: { flex: 1 },
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  frame: {
    position: 'absolute',
    top: -FRAME_BORDER,
    left: -FRAME_BORDER,
    right: -FRAME_BORDER,
    bottom: -FRAME_BORDER,
    borderRadius: FRAME_RADIUS,
    borderWidth: FRAME_BORDER,
    borderColor: colors.introCard,
    backgroundColor: colors.introCard,
    overflow: 'hidden',
    ...shadow.floating,
  },
  overlay: { position: 'absolute' },
  findCard: { right: -26, bottom: -18, width: 196 },
  card: { borderRadius: CARD_RADIUS, padding: CARD_PAD, gap: spacing.xs, backgroundColor: colors.introCard, ...shadow.floating },
  avatar: { width: 30, height: 30, borderRadius: 15 },
  strong: { fontWeight: '800' },
  verified: { color: colors.introVerified, fontWeight: '600' },
  cardButton: { boxShadow: glass.tintedRim, height: 32, borderRadius: CARD_RADIUS - CARD_PAD, backgroundColor: colors.action, alignItems: 'center', justifyContent: 'center' },
  cardButtonText: { color: colors.textInverse, fontWeight: '700' },
  capsule: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.pill,
    paddingVertical: 5,
    paddingLeft: 6,
    paddingRight: 14,
    ...shadow.card,
  },
  ring: { width: RING, height: RING },
  ringTrack: { position: 'absolute', top: 0, left: 0, width: RING, height: RING, borderRadius: RING / 2, borderWidth: RING_STROKE, borderColor: colors.introTrack },
  half: { position: 'absolute', top: 0, width: RING / 2, height: RING, overflow: 'hidden' },
  halfRight: { left: RING / 2 },
  halfLeft: { left: 0 },
  arc: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: RING,
    height: RING,
    borderRadius: RING / 2,
    borderWidth: RING_STROKE,
    borderTopColor: colors.accent,
    borderRightColor: colors.accent,
    borderBottomColor: 'transparent',
    borderLeftColor: 'transparent',
  },
  arcInRight: { left: -RING / 2 },
  chapter: { fontSize: 13, fontWeight: '700' },
  divider: { width: 1, height: 14, backgroundColor: colors.introTrack },
  count: { fontSize: 13, fontVariant: ['tabular-nums'] },
  body: { gap: spacing.sm },
  title: { fontSize: 30, lineHeight: 34, fontWeight: '800', letterSpacing: -0.8 },
  titleWide: { fontSize: 46, lineHeight: 50, fontWeight: '800', letterSpacing: -1.2 },
  mark: { backgroundColor: colors.introMark },
  lead: { fontSize: 16, lineHeight: 23 },
  leadWide: { fontSize: 19, lineHeight: 28 },
  // Clear air between the page's title and the two choices (founder's request of 23/12/2026).
  roles: { gap: spacing.md, marginTop: spacing.xl },
  role: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.introCard,
    borderRadius: radius.xl,
    padding: spacing.md,
    boxShadow: glass.rim,
  },
  roleIcon: {
    width: 46,
    height: 46,
    borderRadius: Math.max(8, radius.xl - spacing.md),
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleIconGold: { backgroundColor: colors.accentSoft },
  signIn: { flexDirection: 'row', justifyContent: 'center', gap: 4, paddingVertical: spacing.sm },
  signInLink: { fontWeight: '700', color: colors.introChipText },
}));

import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, type ReactNode } from 'react';
import { Platform, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';

import { Icon, Tappable, Text } from '@/components/ui';
import { APPEAR_FROM_SCALE } from '@/features/motion/appear';
import { chapterProgress, FRAME_BORDER } from '@/features/intro/layout';
import { screenMatrix, type Crop, type Point } from '@/features/intro/screen';
import { tr, useLanguage, useT } from '@/i18n';
import { colors, radius, shadow, spacing, themedStyles } from '@/theme';

import { step as window } from './timeline';

/**
 * Showcase pages before sign-in, felt design (founder's request of 20/12/2026, mockups approved on 21/12/2026;
 * replaces the photo design): one story told in nine chapters with one owner (« Thomas »), one Pet Sitter
 * (« Camille », green 4PetsGo vest) and the same golden retriever (« Hiky »). Each page: a framed felt illustration,
 * a title with its end highlighted and one line. The app's own windows appear on three pages: Camille's card (search),
 * the negotiation drawn on Thomas's phone screen (price) and Camille's news in the chat (holidays).
 */

export type SlideKey = 'home' | 'leaving' | 'search' | 'price' | 'meeting' | 'handover' | 'holidays' | 'walk' | 'choose';

export type Slide = {
  key: SlideKey;
  /** Name of the chapter in the ring capsule. */
  chapter: string;
  photo: number;
  /** Size of the source picture, in its own pixels (the crop and the screen corners are given in them). */
  picture: { w: number; h: number };
  crop: Crop;
  /** Frame at scale 1, in points (border not included). */
  frame: { w: number; h: number };
  /** Description of the illustration for VoiceOver. */
  alt: string;
  title: string;
  mark: string;
  lead?: string;
};

const PORTRAIT = { w: 1000, h: 1500 };
const FRAME = { w: 280, h: 330 };
const ALT = 'Illustration en feutrine : ';

export const SLIDES: Slide[] = [
  {
    key: 'home',
    chapter: 'Accueil',
    photo: require('@/assets/images/intro/home.jpg'),
    picture: PORTRAIT,
    crop: { x: 0, y: 140, width: 1000 },
    frame: FRAME,
    alt: `${ALT}Thomas et son golden retriever assis sur les marches de la maison, ils sourient`,
    title: 'Bienvenue sur',
    mark: '4PetsGo',
    lead: 'Des Pet Sitters de confiance, près de chez vous.',
  },
  {
    key: 'leaving',
    chapter: 'Départ',
    photo: require('@/assets/images/intro/leaving.jpg'),
    picture: PORTRAIT,
    crop: { x: 0, y: 180, width: 1000 },
    frame: FRAME,
    alt: `${ALT}le golden retriever triste couché sur le tapis, Thomas part avec sa valise`,
    title: 'Vous partez…',
    mark: 'et lui\u00a0?',
    lead: 'Pensions complètes, proches pas libres, aucune nouvelle.',
  },
  {
    key: 'search',
    chapter: 'Recherche',
    photo: require('@/assets/images/intro/search.jpg'),
    picture: PORTRAIT,
    crop: { x: 0, y: 140, width: 1000 },
    frame: FRAME,
    alt: `${ALT}Thomas, à la table de la cuisine, cherche un Pet Sitter sur son téléphone ; son golden retriever pose la tête sur son genou`,
    title: 'Trouvez',
    mark: 'votre Pet Sitter',
    lead: 'Des profils vérifiés près de chez vous. Une seule demande.',
  },
  {
    key: 'price',
    chapter: 'Le prix',
    photo: require('@/assets/images/intro/price.jpg'),
    picture: { w: 1080, h: 1350 },
    crop: { x: 60, y: 30, width: 960 },
    frame: { w: 300, h: 368 },
    alt: `${ALT}par-dessus l'épaule de Thomas : sur son téléphone, la négociation avec Camille ; son golden retriever, la tête sur sa jambe`,
    title: 'Le juste prix,',
    mark: 'fixé ensemble',
    lead: 'Une demande, plusieurs Pet Sitters. Vous choisissez.',
  },
  {
    key: 'meeting',
    chapter: 'Rencontre',
    photo: require('@/assets/images/intro/meeting.jpg'),
    picture: PORTRAIT,
    crop: { x: 0, y: 120, width: 1000 },
    frame: FRAME,
    alt: `${ALT}Camille, la Pet Sitter en gilet 4PetsGo, fait connaissance avec le golden retriever devant la porte de Thomas`,
    title: 'Des Pet Sitters',
    mark: 'de confiance',
    lead: 'Identité vérifiée et avis des propriétaires.',
  },
  {
    key: 'handover',
    chapter: 'Les clés',
    photo: require('@/assets/images/intro/handover.jpg'),
    picture: PORTRAIT,
    crop: { x: 0, y: 60, width: 1000 },
    frame: FRAME,
    alt: `${ALT}Thomas confie les clés de la maison à Camille, en gilet 4PetsGo, le golden retriever entre eux`,
    title: 'Pensé pour',
    mark: 'la sécurité de tous',
    lead: 'Codes de remise et de fin. Pet Sitter payé à la fin.',
  },
  {
    key: 'holidays',
    chapter: 'Vacances',
    photo: require('@/assets/images/intro/holidays.jpg'),
    picture: PORTRAIT,
    crop: { x: 0, y: 120, width: 1000 },
    frame: FRAME,
    alt: `${ALT}Thomas en chemise bleue, en vacances à la plage, sourit en regardant son téléphone`,
    title: 'Des nouvelles',
    mark: 'tous les jours',
    lead: 'Photos et récit de la première nuit, dans votre chat.',
  },
  {
    key: 'walk',
    chapter: 'Promenade',
    photo: require('@/assets/images/intro/walk.jpg'),
    picture: PORTRAIT,
    crop: { x: 0, y: 40, width: 1000 },
    frame: FRAME,
    alt: `${ALT}Camille, en gilet 4PetsGo, promène le golden retriever dans un parc`,
    title: 'Vous aimez les animaux\u00a0?',
    mark: 'Gagnez de l’argent',
    lead: 'Vous fixez vos prix et gardez quand vous voulez.',
  },
  {
    key: 'choose',
    chapter: 'Retrouvailles',
    photo: require('@/assets/images/intro/reunion.jpg'),
    picture: PORTRAIT,
    crop: { x: 0, y: 140, width: 1000 },
    frame: FRAME,
    alt: `${ALT}Thomas, de retour de vacances, rit pendant que son golden retriever lui lèche la joue`,
    title: 'Votre animal entre',
    mark: 'de bonnes pattes',
  },
];

/** Corners of the phone screen in the « Le prix » picture (top left, top right, bottom right, bottom left). */
const PRICE_SCREEN: [Point, Point, Point, Point] = [
  [436, 160],
  [645, 142],
  [683, 582],
  [475, 600],
];
/** The window drawn on that screen, in points before the perspective. */
const SCREEN_W = 200;
const SCREEN_H = 420;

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

/** The app windows laid on a frame appear like every window of the app (motion rule 1): from 0.96 and transparent. */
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
 * The framed illustration at `scale`: a slow push-in while the page is shown (still with reduced motion), the
 * negotiation drawn on the phone screen of the « Le prix » page, and the example window of the page beside it.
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
  const w = Math.round(slide.frame.w * scale);
  const h = Math.round(slide.frame.h * scale);
  const k = w / slide.crop.width;
  return (
    <View style={{ width: w, height: h }}>
      <View style={styles.frame} accessible accessibilityRole="image" accessibilityLabel={tt(slide.alt)}>
        <Animated.View style={[styles.fill, zoomStyle]}>
          <Image
            source={slide.photo}
            style={{ position: 'absolute', left: -slide.crop.x * k, top: -slide.crop.y * k, width: slide.picture.w * k, height: slide.picture.h * k }}
            contentFit="fill"
          />
          {slide.key === 'price' ? <PhoneScreen matrix={screenMatrix(PRICE_SCREEN, slide.crop, w, SCREEN_W, SCREEN_H)} /> : null}
        </Animated.View>
      </View>
      {slide.key === 'search' ? (
        <Appear t={t} style={[styles.overlay, styles.findCard]}>
          <FindCard />
        </Appear>
      ) : null}
      {slide.key === 'holidays' ? (
        <Appear t={t} style={[styles.overlay, styles.newsCard]}>
          <NewsCard />
        </Appear>
      ) : null}
    </View>
  );
}

/** Thomas's phone in the « Le prix » illustration: Camille's offers, then « Accepter », under the screen's glass. */
function PhoneScreen({ matrix }: { matrix: number[] }) {
  // React Native reads a 4 × 4 `matrix`; react-native-web only knows it as a CSS `matrix3d` (same column-major order).
  const perspective = Platform.OS === 'web' ? { transform: `matrix3d(${matrix.join(',')})` } : { transform: [{ matrix }] };
  return (
    <View style={[styles.screen, perspective]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={styles.screenInner}>
        <View style={styles.row}>
          <Image source={CAMILLE} style={styles.screenAvatar} />
          <View>
            <Text variant="title" style={styles.screenName} raw>
              Camille
            </Text>
            <Text variant="caption" color="textMuted">
              Garde · Hiky
            </Text>
          </View>
        </View>
        <View style={[styles.bubble, styles.bubbleMine]}>
          <Text variant="displayM" style={styles.bubbleText} raw>
            120 €
          </Text>
        </View>
        <View style={[styles.bubble, styles.bubbleHers]}>
          <Text variant="displayM" style={styles.bubbleText} raw>
            140 €
          </Text>
        </View>
        <View style={styles.flex} />
        <View style={styles.screenCard}>
          <Text variant="displayL" style={styles.screenPrice} raw>
            140 €
          </Text>
          <View style={styles.screenAccept}>
            <Text variant="title" style={styles.screenAcceptText}>
              Accepter
            </Text>
          </View>
        </View>
      </View>
      <LinearGradient
        colors={[colors.introGlare, colors.introGlareSoft, colors.introGlareClear]}
        locations={[0, 0.32, 0.48]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0.7 }}
        style={styles.fill}
        pointerEvents="none"
      />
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
            Identité vérifiée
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

/** Camille's news in the mission chat, as the owner reads it on holiday. */
function NewsCard() {
  return (
    <View style={[styles.card, styles.newsInner]}>
      <Image source={CAMILLE} style={styles.newsAvatar} />
      <View style={styles.flex}>
        <Text variant="caption" style={styles.strong} raw>
          Camille
        </Text>
        <Text variant="caption">Hiky va très bien, il connaît déjà les coins de la maison. La nuit s’est merveilleusement passée !</Text>
      </View>
    </View>
  );
}

/**
 * Chapter capsule: a ring that fills with the scroll (n / 9), the chapter's name and « n/9 ». The ring is two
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
            <Icon name="mci:paw" size={20} color="action" />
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
const SCREEN_RADIUS = 24;
const SCREEN_PAD = 14;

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
  findCard: { right: -26, bottom: 16, width: 196 },
  newsCard: { left: -26, bottom: 14, width: 220 },
  card: { backgroundColor: colors.introCard, borderRadius: CARD_RADIUS, padding: CARD_PAD, gap: spacing.xs, ...shadow.floating },
  avatar: { width: 30, height: 30, borderRadius: 15 },
  strong: { fontWeight: '800' },
  verified: { color: colors.introVerified, fontWeight: '600' },
  cardButton: { height: 32, borderRadius: CARD_RADIUS - CARD_PAD, backgroundColor: colors.action, alignItems: 'center', justifyContent: 'center' },
  cardButtonText: { color: colors.textInverse, fontWeight: '700' },
  newsInner: { flexDirection: 'row', alignItems: 'flex-start', padding: spacing.xs },
  newsAvatar: { width: 26, height: 26, borderRadius: 13 },
  screen: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: SCREEN_W,
    height: SCREEN_H,
    transformOrigin: 'left top',
    backgroundColor: colors.background,
    borderRadius: SCREEN_RADIUS,
    borderWidth: 1,
    borderColor: colors.introScreenEdge,
    overflow: 'hidden',
  },
  screenInner: { flex: 1, paddingTop: 30, paddingHorizontal: SCREEN_PAD, paddingBottom: 16, gap: 12 },
  screenAvatar: { width: 38, height: 38, borderRadius: 19 },
  screenName: { fontSize: 19, lineHeight: 23, fontWeight: '800' },
  bubble: { paddingVertical: 8, paddingHorizontal: SCREEN_PAD },
  bubbleMine: { alignSelf: 'flex-end', backgroundColor: colors.bubbleOwn, borderRadius: 18, borderBottomRightRadius: 4 },
  bubbleHers: { alignSelf: 'flex-start', backgroundColor: colors.introCard, borderRadius: 18, borderBottomLeftRadius: 4 },
  bubbleText: { fontSize: 26, lineHeight: 31, fontWeight: '800' },
  screenCard: { backgroundColor: colors.introCard, borderRadius: SCREEN_RADIUS - 4, padding: SCREEN_PAD, gap: 10 },
  screenPrice: { fontSize: 46, lineHeight: 48, fontWeight: '800', letterSpacing: -1 },
  screenAccept: { height: 54, borderRadius: SCREEN_RADIUS - 4 - SCREEN_PAD, backgroundColor: colors.action, alignItems: 'center', justifyContent: 'center' },
  screenAcceptText: { fontSize: 22, lineHeight: 26, fontWeight: '800', color: colors.textInverse },
  capsule: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.introCard,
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
  roles: { gap: spacing.sm, marginTop: spacing.xs },
  role: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.introCard,
    borderRadius: radius.xl,
    padding: spacing.md,
    ...shadow.card,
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

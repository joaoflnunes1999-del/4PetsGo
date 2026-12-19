import { Image, type ImageContentPosition } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';

import { Icon, Tappable, Text, type IconName } from '@/components/ui';
import { APPEAR_FROM_SCALE } from '@/features/motion/appear';
import { tr, useLanguage } from '@/i18n';
import { colors, radius, shadow, spacing, themedStyles } from '@/theme';

import { step as window } from './timeline';

/**
 * Showcase pages before sign-in, photo design (founder's request of 19/12/2026, mockups approved the same day;
 * replaces the drawn scenes): one story with one owner (« Thomas »), one Pet Sitter (« Camille ») and the same golden
 * retriever, in the order it happens. Each page: a photo at the top that melts into the ground, then the words; the
 * examples laid on the photos are the app's own windows (an offer being negotiated, the First Night Update in the chat).
 */

export type SlideKey = 'home' | 'leaving' | 'price' | 'meeting' | 'handover' | 'holidays' | 'walk' | 'choose';

type Item = { icon: IconName; text: string };

export type Slide = {
  key: SlideKey;
  photo: number;
  /** Where the photo is anchored when cropped (the faces stay in view). */
  position: ImageContentPosition;
  title: string;
  mark: string;
  /** The title breaks before its highlighted end (« Vous aimez les animaux ? / Gagnez de l'argent »). */
  breakBefore?: boolean;
  lead?: string;
  chips?: Item[];
  crosses?: string[];
  items?: Item[];
  grid?: Item[];
  honey?: boolean;
  /** Photos whose subject is low in the frame: the melt into the ground starts later. */
  lowFade?: boolean;
  /** Darker photo under the chat example. */
  shaded?: boolean;
};

export const SLIDES: Slide[] = [
  {
    key: 'home',
    photo: require('@/assets/images/intro/home.jpg'),
    position: { left: '50%', top: '30%' },
    title: 'Bienvenue sur',
    mark: '4PetsGo',
    lead: 'Des Pet Sitters de confiance près de chez vous, pour la garde, les visites et les promenades.',
    chips: [
      { icon: 'shield', text: 'Identité vérifiée' },
      { icon: 'star', text: 'Avis des deux côtés' },
      { icon: 'lock', text: 'Données en Europe' },
    ],
  },
  {
    key: 'leaving',
    photo: require('@/assets/images/intro/leaving.jpg'),
    position: { left: '50%', top: '100%' },
    lowFade: true,
    title: 'Vous partez…',
    mark: 'et lui ?',
    crosses: ['Pensions souvent complètes', 'Famille et amis pas toujours libres', 'Aucune nouvelle pendant le séjour', 'Prix flous, mauvaises surprises'],
  },
  {
    key: 'price',
    photo: require('@/assets/images/intro/price.jpg'),
    position: { left: '50%', top: '30%' },
    title: 'Le juste prix,',
    mark: 'fixé ensemble',
    items: [
      { icon: 'send', text: 'Une demande, plusieurs Pet Sitters' },
      { icon: 'clock', text: '48 h pour répondre' },
      { icon: 'tag', text: 'Un prix minimum juste, sans surprise' },
    ],
  },
  {
    key: 'meeting',
    photo: require('@/assets/images/intro/meeting.jpg'),
    position: { left: '50%', top: '45%' },
    title: 'Des Pet Sitters',
    mark: 'de confiance',
    items: [
      { icon: 'shield', text: 'Identité vérifiée et avis des propriétaires' },
      { icon: 'home', text: 'Logement, jardin, enfants : tout est clair' },
      { icon: 'map-pin', text: 'Votre adresse n’est jamais affichée' },
    ],
  },
  {
    key: 'handover',
    photo: require('@/assets/images/intro/handover.jpg'),
    position: { left: '50%', top: '40%' },
    title: 'Pensé pour',
    mark: 'la sécurité de tous',
    grid: [
      { icon: 'grid', text: 'Codes de remise et de fin' },
      { icon: 'credit-card', text: 'Pet Sitter payé à la fin' },
      { icon: 'star', text: 'Avis honnêtes' },
      { icon: 'lock', text: 'Données en Europe' },
    ],
  },
  {
    key: 'holidays',
    photo: require('@/assets/images/intro/holidays.jpg'),
    position: { left: '35%', top: '30%' },
    shaded: true,
    title: 'Des nouvelles',
    mark: 'à chaque étape',
    items: [
      { icon: 'moon', text: 'Le récit de la première nuit' },
      { icon: 'camera', text: 'Une photo toutes les 48 h au moins' },
      { icon: 'message-circle', text: 'Un chat rien que pour vous deux' },
    ],
  },
  {
    key: 'walk',
    photo: require('@/assets/images/intro/walk.jpg'),
    position: { left: '50%', top: '40%' },
    honey: true,
    title: 'Vous aimez les animaux ?',
    mark: 'Gagnez de l’argent',
    breakBefore: true,
    items: [
      { icon: 'mci:currency-eur', text: 'Vous fixez vos prix' },
      { icon: 'clock', text: 'Vous gardez quand vous voulez' },
      { icon: 'mci:paw', text: 'Commission de 5 % à 1 % selon le niveau' },
    ],
  },
  {
    key: 'choose',
    photo: require('@/assets/images/intro/reunion.jpg'),
    position: { left: '50%', top: '35%' },
    title: 'Votre animal entre',
    mark: 'de bonnes pattes',
  },
];

/** Ground of each page: pale green, honey for the Pet Sitter page (read at render: day and night). */
export const slideGround = (s: Slide) => (s.honey ? colors.introGroundHoney : colors.introGround);

const iconTone = (i: number) =>
  [
    [colors.introIcon1Soft, colors.introIcon1],
    [colors.introIcon2Soft, colors.introIcon2],
    [colors.introIcon3Soft, colors.introIcon3],
    [colors.introIcon4Soft, colors.introIcon4],
  ][i % 4];

/**
 * Plays once each time the page comes into view: 0 → 1 over the stagger of its items. Motion rule 10: with « Réduire
 * les animations », everything is shown at once.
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

/** One line, card or chip of the page: rises 10 pt and fades in, after the ones before it. */
function Rise({ t, index, children, style }: { t: SharedValue<number>; index: number; children: ReactNode; style?: object }) {
  const anim = useAnimatedStyle(() => {
    const p = window(t.value, 0.08 * index, 0.08 * index + 0.5);
    return { opacity: p, transform: [{ translateY: (1 - p) * 10 }] };
  });
  return <Animated.View style={[style, anim]}>{children}</Animated.View>;
}

/** The app windows laid on a photo appear like every window of the app (motion rule 1): from 0.96 and transparent. */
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

/** The photo: a slow push-in while the page is shown (still with reduced motion), melted into the page's ground. */
export function SlidePhoto({ slide, active, height }: { slide: Slide; active: boolean; height: number }) {
  const reduced = useReducedMotion();
  const zoom = useSharedValue(1);
  useEffect(() => {
    zoom.set(1);
    if (active && !reduced) zoom.set(withTiming(1.06, { duration: 9000, easing: Easing.out(Easing.quad) }));
  }, [active, reduced, zoom]);
  const zoomStyle = useAnimatedStyle(() => ({ transform: [{ scale: zoom.value }] }));
  const ground = slideGround(slide);
  const fade = slide.shaded
    ? ([colors.introPhotoShade, colors.introPhotoShade, colors.introPhotoClear, ground] as const)
    : ([colors.introPhotoShade, colors.introPhotoClear, colors.introPhotoClear, ground] as const);
  const stops = slide.shaded ? ([0, 0.4, 0.6, 0.99] as const) : slide.lowFade ? ([0, 0.2, 0.86, 1] as const) : ([0, 0.2, 0.55, 0.99] as const);
  return (
    <View style={[styles.photo, { height }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[styles.fill, zoomStyle]}>
        <Image source={slide.photo} style={styles.fill} contentFit="cover" contentPosition={slide.position} />
      </Animated.View>
      <LinearGradient colors={fade} locations={stops} style={styles.fill} />
    </View>
  );
}

/** The app's own windows laid on the photo of a page. */
export function SlideOverlay({ slide, t, width, photoHeight }: { slide: Slide; t: SharedValue<number>; width: number; photoHeight: number }) {
  if (slide.key === 'price') {
    return (
      <Appear t={t} style={[styles.offer, { top: photoHeight * 0.47, width: Math.min(252, width - spacing.xl * 2) }]}>
        <OfferCard />
      </Appear>
    );
  }
  if (slide.key === 'holidays') {
    return (
      <Appear t={t} style={[styles.chat, { top: photoHeight * 0.27, width: Math.min(222, width * 0.57) }]}>
        <FirstNightChat />
      </Appear>
    );
  }
  if (slide.key === 'walk') {
    return (
      <Appear t={t} style={[styles.freePill, { top: photoHeight * 0.48 }]}>
        <Icon name="gift" size={16} color="onGoldDeep" />
        <Text variant="label" style={styles.freeText}>
          Inscription gratuite
        </Text>
      </Appear>
    );
  }
  return null;
}

/** As the owner sees a Pet Sitter's counter-offer (`ThreadCard`): name, badge, price, time left, actions. */
function OfferCard() {
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Image source={require('@/assets/images/intro/camille.jpg')} style={styles.avatar} />
        <View style={styles.flex}>
          <Text variant="bodyStrong" raw>
            Camille
          </Text>
          <Text variant="caption" color="textMuted" numberOfLines={1}>
            2 propositions
          </Text>
        </View>
        <View style={styles.badge}>
          <Text variant="label" style={styles.badgeText} numberOfLines={1}>
            En négociation
          </Text>
        </View>
      </View>
      <Text variant="displayM" style={styles.price} raw>
        140,00 €
      </Text>
      <Text variant="caption" color="textMuted" numberOfLines={1}>
        Proposé par Camille · il reste 46 h
      </Text>
      <View style={styles.accept}>
        <Icon name="check" size={15} color="textInverse" />
        <Text variant="label" color="textInverse">
          Accepter 140,00 €
        </Text>
      </View>
      <View style={styles.row}>
        <View style={[styles.secondary, styles.flex]}>
          <Text variant="label">
            Contre-proposer
          </Text>
        </View>
        <View style={[styles.ghost, styles.flex]}>
          <Text variant="label" color="textMuted">
            Refuser
          </Text>
        </View>
      </View>
    </View>
  );
}

/** The mission chat as the owner sees it on holiday: the First Night Update from the Pet Sitter, then his answer. */
function FirstNightChat() {
  return (
    <View style={styles.chatInner}>
      <View style={styles.row}>
        <Image source={require('@/assets/images/intro/camille.jpg')} style={styles.chatAvatar} />
        <View style={styles.flex}>
          <Text variant="label" style={styles.onPhoto} raw>
            @Camille
          </Text>
          <Text variant="caption" style={styles.onPhotoMuted} numberOfLines={1}>
            Pet Sitter · en ligne
          </Text>
        </View>
      </View>
      <View style={styles.fnu}>
        <View style={styles.row}>
          <View style={styles.moon}>
            <Icon name="moon" size={14} color="action" />
          </View>
          <View style={styles.flex}>
            <Text variant="label" numberOfLines={1}>
              First Night Update
            </Text>
            <Text variant="caption" color="textMuted" numberOfLines={1}>
              Pistache · 1re nuit
            </Text>
          </View>
          <View style={styles.done}>
            <Icon name="check" size={12} color="textInverse" />
          </View>
        </View>
        <Text variant="caption" color="textMuted">
          Sa première nuit
        </Text>
        <Text variant="label">Tranquillement</Text>
        <Text variant="caption" color="textMuted">
          Ce matin
        </Text>
        <Text variant="label">Calme et détendu</Text>
        <Image source={require('@/assets/images/intro/first-night.jpg')} style={styles.fnuPhoto} contentFit="cover" />
        <Text variant="caption" color="textMuted" align="right" style={styles.small}>
          Envoyé par @Camille à 8:12
        </Text>
      </View>
      <View style={styles.reply}>
        <Text variant="label">Merci, ça me rassure !</Text>
        <Text variant="caption" color="textMuted" style={styles.small} raw>
          8:14 <Text variant="caption" style={styles.ticks} raw>✓✓</Text>
        </Text>
      </View>
    </View>
  );
}

/** Title (end highlighted, as on the site), then the page's words: lead and chips, worries, list or grid. */
export function SlideBody({ slide, t, children }: { slide: Slide; t: SharedValue<number>; children?: ReactNode }) {
  const language = useLanguage();
  const mark = slide.honey ? colors.introMarkHoney : colors.introMark;
  return (
    <View style={styles.body}>
      <Text variant="displayL" accessibilityRole="header" style={styles.title} raw>
        {tr(slide.title, language)}
        {slide.breakBefore ? '\n' : ' '}
        <Text variant="displayL" style={[styles.title, { backgroundColor: mark }]} raw>
          {tr(slide.mark, language)}
        </Text>
      </Text>
      {slide.lead ? (
        <Text variant="callout" color="textMuted" style={styles.lead}>
          {slide.lead}
        </Text>
      ) : null}
      {slide.chips ? (
        <View style={styles.chips}>
          {slide.chips.map((c, i) => (
            <Rise key={c.text} t={t} index={i} style={styles.chip}>
              <Icon name={c.icon} size={14} color="action" />
              <Text variant="label" style={styles.chipText}>
                {c.text}
              </Text>
            </Rise>
          ))}
        </View>
      ) : null}
      {slide.crosses ? (
        <View style={styles.list}>
          {slide.crosses.map((c, i) => (
            <Rise key={c} t={t} index={i} style={styles.item}>
              <View style={[styles.itemIcon, styles.cross]}>
                <Icon name="x" size={15} color={colors.introCross} />
              </View>
              <Text variant="callout" style={styles.itemText}>
                {c}
              </Text>
            </Rise>
          ))}
        </View>
      ) : null}
      {slide.items ? (
        <View style={styles.list}>
          {slide.items.map((it, i) => {
            const [soft, strong] = iconTone(i);
            return (
              <Rise key={it.text} t={t} index={i} style={styles.item}>
                <View style={[styles.itemIcon, { backgroundColor: soft }]}>
                  <Icon name={it.icon} size={15} color={strong} />
                </View>
                <Text variant="callout" style={styles.itemText}>
                  {it.text}
                </Text>
              </Rise>
            );
          })}
        </View>
      ) : null}
      {slide.grid ? (
        <View style={styles.grid}>
          {slide.grid.map((g, i) => (
            <Rise key={g.text} t={t} index={i} style={styles.cell}>
              <Icon name={g.icon} size={16} color="action" />
              <Text variant="label" style={styles.flex}>
                {g.text}
              </Text>
            </Rise>
          ))}
        </View>
      ) : null}
      {slide.key === 'walk' ? (
        <Rise t={t} index={3} style={styles.pro}>
          <Icon name="mci:check-decagram" size={15} color="accentStrong" />
          <Text variant="label" style={styles.proText}>
            4PetsGo Pro en option · 0 % de commission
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

const CARD_RADIUS = radius.xl;
const CARD_PAD = spacing.md;

const styles = themedStyles(() => ({
  flex: { flex: 1 },
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  photo: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  body: { gap: spacing.sm, paddingHorizontal: spacing.xl },
  title: { fontSize: 30, lineHeight: 34, fontWeight: '800', letterSpacing: -0.5 },
  lead: { fontSize: 16, lineHeight: 22 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.introChip,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
  },
  chipText: { color: colors.introChipText },
  list: { gap: spacing.sm, marginTop: spacing.xs },
  item: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  itemIcon: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  itemText: { flex: 1, fontWeight: '600' },
  cross: { backgroundColor: colors.introCrossSoft },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs },
  cell: {
    flexBasis: '48%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.introCard,
    borderRadius: radius.lg,
    padding: spacing.sm,
    ...shadow.card,
  },
  pro: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.xs,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
  },
  proText: { color: colors.accentStrong },
  offer: { position: 'absolute', right: spacing.sm },
  card: { backgroundColor: colors.introCard, borderRadius: CARD_RADIUS, padding: CARD_PAD, gap: 4, ...shadow.floating },
  avatar: { width: 38, height: 38, borderRadius: 19 },
  badge: { backgroundColor: colors.introBadge, paddingHorizontal: spacing.xs, paddingVertical: 2, borderRadius: radius.pill },
  badgeText: { color: colors.introBadgeText, fontSize: 11 },
  price: { fontSize: 28, lineHeight: 34, fontWeight: '800', marginTop: spacing.xs },
  accept: {
    marginTop: spacing.xs,
    height: 38,
    borderRadius: Math.max(8, CARD_RADIUS - CARD_PAD),
    backgroundColor: colors.action,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secondary: { height: 32, borderRadius: Math.max(8, CARD_RADIUS - CARD_PAD), backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  ghost: { height: 32, alignItems: 'center', justifyContent: 'center' },
  chat: {
    position: 'absolute',
    right: spacing.sm,
    backgroundColor: colors.introChatGlass,
    borderColor: colors.introGlassBorder,
    borderWidth: 1,
    borderRadius: 26,
    padding: spacing.xs,
    ...shadow.floating,
  },
  chatInner: { gap: spacing.xs },
  chatAvatar: { width: 34, height: 34, borderRadius: 17 },
  onPhoto: { color: colors.introOnPhoto },
  onPhotoMuted: { color: colors.introOnPhoto, opacity: 0.85 },
  fnu: { backgroundColor: colors.introCard, borderRadius: 18, borderBottomLeftRadius: 6, padding: spacing.sm, gap: 1 },
  moon: { width: 28, height: 28, borderRadius: 9, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  done: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.success, alignItems: 'center', justifyContent: 'center' },
  fnuPhoto: { width: '100%', height: 78, borderRadius: 10, marginTop: spacing.xs },
  small: { fontSize: 10.5, lineHeight: 14 },
  reply: {
    alignSelf: 'flex-end',
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.xs,
    backgroundColor: colors.bubbleOwn,
    borderRadius: 18,
    borderBottomRightRadius: 6,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  ticks: { color: colors.readTicks, fontWeight: '800' },
  freePill: {
    position: 'absolute',
    left: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.accent,
    ...shadow.floating,
  },
  freeText: { color: colors.onGoldDeep, fontWeight: '800' },
  roles: { gap: spacing.sm, marginTop: spacing.sm },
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
  signIn: { flexDirection: 'row', justifyContent: 'center', gap: 4, paddingVertical: spacing.sm, marginTop: spacing.xs },
  signInLink: { fontWeight: '700', color: colors.introChipText },
}));

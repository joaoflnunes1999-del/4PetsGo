import { Image } from 'expo-image';
import { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { Icon, Text, type IconName } from '@/components/ui';
import { colors, radius, shadow, spacing, themedStyles } from '@/theme';

import { step } from './timeline';

/**
 * Showcase pages in the current design (founder's request, 06/12/2026, mockups approved the same day): a
 * presentation page first, the pain page with the site's 3D plane passing behind, then the Owner Club and
 * 4PetsGo Pro. Each scene plays once when its page comes on screen and rests on its last frame; with "Reduce
 * motion" it shows that frame at once.
 */
type SceneProps = { active: boolean; width: number; height: number };

const PETS = [require('@/assets/images/welcome/beagle.jpg'), require('@/assets/images/welcome/cat.jpg'), require('@/assets/images/welcome/aussie.jpg')];
const SAD_DOG = require('@/assets/images/sad-dog.jpg');
/** The site's plane (3D render given by the founder, recoloured in the brand greens; site/img/CREDITS.md). */
const PLANE = require('@/assets/images/plane.webp');
const PLANE_RATIO = 524 / 720;
/** The picture's nose points 29.4° above the horizon (same value as the site). */
const PLANE_NOSE = -29.4;

/** Plays 0 → 1 once while the page is shown (and again when it comes back), the last frame with "Reduce motion". */
function useOnce(active: boolean, ms: number) {
  const t = useSharedValue(0);
  const reduced = useReducedMotion();
  useEffect(() => {
    cancelAnimation(t);
    if (!active) {
      t.value = 0;
      return;
    }
    if (reduced) {
      t.value = 1;
      return;
    }
    t.value = 0;
    t.value = withTiming(1, { duration: ms, easing: Easing.linear });
  }, [active, ms, reduced, t]);
  return t;
}

/** Rises a little from below, then settles. */
function riseStyle(t: number, from: number, len = 0.14) {
  'worklet';
  const p = step(t, from, from + len);
  return { opacity: p, transform: [{ translateY: interpolate(p, [0, 1], [14, 0]) }] };
}

/** Pops with a small overshoot. */
function popStyle(t: number, from: number, len = 0.14) {
  'worklet';
  const p = step(t, from, from + len);
  return { opacity: interpolate(p, [0, 0.3], [0, 1], 'clamp'), transform: [{ scale: interpolate(p, [0, 0.7, 1], [0.5, 1.07, 1]) }] };
}

type CardTone = 'red' | 'green' | 'gold';
const tones = (): Record<CardTone, { bg: string; fg: string }> => ({
  red: { bg: colors.dangerSoft, fg: colors.danger },
  green: { bg: colors.primarySoft, fg: colors.action },
  gold: { bg: colors.accentSoft, fg: colors.accentStrong },
});

/** A white card with a round pictogram, a title and a line (worries, Club and Pro advantages). */
function SceneCard({ t, from, icon, tone, title, sub, compact, testID }: { t: SharedValue<number>; from: number; icon: IconName; tone: CardTone; title: string; sub: string; compact?: boolean; testID?: string }) {
  const style = useAnimatedStyle(() => riseStyle(t.value, from));
  return (
    <Animated.View style={[styles.card, style]} testID={testID}>
      <View style={[styles.cardIcon, compact ? styles.cardIconSmall : null, { backgroundColor: tones()[tone].bg }]}>
        <Icon name={icon} size={18} color={tones()[tone].fg} />
      </View>
      <View style={styles.flex}>
        <Text variant={compact ? 'callout' : 'bodyStrong'} numberOfLines={compact ? 1 : 2} style={compact ? styles.bold : null}>
          {title}
        </Text>
        {/* On short screens (iPhone SE…) the cards keep only their title, so nothing overlaps the page text. */}
        {compact ? null : (
          <Text variant="caption" color="textMuted" numberOfLines={2}>
            {sub}
          </Text>
        )}
      </View>
    </Animated.View>
  );
}

// ---------------------------------------------------------------------------
// 0 · Presentation: the happy pets, the three services and where 4PetsGo is open.
// ---------------------------------------------------------------------------

function PetBubble({ t, index, size, left, top }: { t: SharedValue<number>; index: number; size: number; left: number; top: number }) {
  const style = useAnimatedStyle(() => {
    const p = popStyle(t.value, 0.05 + index * 0.1, 0.2);
    return { ...p, transform: [...p.transform, { translateY: Math.sin((t.value * 3 + index) * Math.PI) * 3 * step(t.value, 0.4, 1) }] };
  });
  return (
    <Animated.View style={[styles.petBubble, { width: size, height: size, borderRadius: size / 2, left, top, zIndex: index === 1 ? 2 : 1 }, style]}>
      <Image source={PETS[index]} style={StyleSheet.absoluteFill} contentFit="cover" />
    </Animated.View>
  );
}

function Chip({ t, from, icon, label }: { t: SharedValue<number>; from: number; icon: IconName; label: string }) {
  const style = useAnimatedStyle(() => popStyle(t.value, from));
  return (
    <Animated.View style={[styles.chip, style]}>
      <Icon name={icon} size={16} color="action" />
      <Text variant="callout" color="action" style={styles.bold}>
        {label}
      </Text>
    </Animated.View>
  );
}

export function HelloScene({ active, width, height }: SceneProps) {
  const t = useOnce(active, 2600);
  const big = Math.min(190, width * 0.46, height * 0.62);
  const small = big * 0.8;
  const row = Math.min(width, big + small * 1.7);
  const left0 = (width - row) / 2;
  return (
    <View style={[styles.stage, { width, height, justifyContent: 'center', gap: spacing.lg }]} pointerEvents="none">
      <View style={{ width, height: big + 8 }}>
        <PetBubble t={t} index={0} size={small} left={left0} top={big - small} />
        <PetBubble t={t} index={1} size={big} left={(width - big) / 2} top={0} />
        <PetBubble t={t} index={2} size={small} left={left0 + row - small} top={big - small} />
      </View>
      <View style={styles.chips}>
        <Chip t={t} from={0.35} icon="mci:home-heart" label="Garde" />
        <Chip t={t} from={0.42} icon="mci:door-open" label="Visite" />
        <Chip t={t} from={0.49} icon="mci:paw" label="Promenade" />
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// 1 · The pain, with the plane leaving behind the dog and the worries (as on the site).
// ---------------------------------------------------------------------------

const WORRIES: { icon: IconName; title: string; sub: string }[] = [
  { icon: 'mci:home-group', title: 'Pensions souvent surbookées', sub: 'Le vôtre attend son tour.' },
  { icon: 'mci:account-question', title: 'Proches pas toujours disponibles', sub: 'Et vous n’osez plus demander.' },
  { icon: 'mci:cellphone-off', title: 'Aucune nouvelle pendant le séjour', sub: 'Vous partez l’esprit inquiet.' },
];

export function PainScene({ active, width, height }: SceneProps) {
  const t = useOnce(active, 4600);
  // A big photo of the dog, its words above it (founder's request, 06/12/2026).
  // The cards keep only their title below 440 pt, so the photo takes what is left (bubble ≈ 60 pt, 3 cards).
  const compact = height < 440;
  // Very short screens (iPhone SE): two worries only, so nothing ever covers the title.
  const worries = height < 330 ? WORRIES.slice(0, 2) : WORRIES;
  const photo = Math.max(72, Math.min(230, width * 0.62, height - 76 - worries.length * (compact ? 50 : 66) - spacing.lg));
  const planeW = Math.min(300, width * 0.72);
  const planeH = planeW * PLANE_RATIO;
  // One pass, same speed from start to finish: in from the left, a little under the first card, out on the right
  // level with the top of the dog's photo; a 13° climb, big entering, smaller leaving.
  const climb = (13 * Math.PI) / 180;
  const exitY = 72;
  const plane = useAnimatedStyle(() => {
    const p = step(t.value, 0, 1);
    const startX = -planeW * 0.6;
    const endX = width + planeW * 0.5;
    const x = startX + (endX - startX) * p;
    const y = exitY + Math.tan(climb) * (width - x);
    const size = 1 - 0.58 * p;
    return {
      opacity: p <= 0 || p >= 1 ? 0 : 0.9,
      transform: [{ translateX: x - planeW / 2 }, { translateY: y - planeH / 2 }, { rotate: `${(-climb * 180) / Math.PI - PLANE_NOSE}deg` }, { scale: size }],
    };
  });
  const dog = useAnimatedStyle(() => popStyle(t.value, 0, 0.12));
  const say = useAnimatedStyle(() => popStyle(t.value, 0.1, 0.12));
  return (
    <View style={[styles.stage, { width, height }]} pointerEvents="none">
      <Animated.View style={[styles.plane, { width: planeW, height: planeH }, plane]} testID="intro-plane">
        <Image source={PLANE} style={[StyleSheet.absoluteFill, Platform.OS === 'web' ? styles.planeBlur : null]} contentFit="contain" blurRadius={Platform.OS === 'web' ? 0 : 1} />
      </Animated.View>
      <View style={styles.dogRow}>
        <Animated.View style={[styles.say, say]}>
          <Text variant="callout" style={styles.bold}>
            Tu pars… et moi, qui va s’occuper de moi ?
          </Text>
          <View style={styles.sayTail} />
        </Animated.View>
        <Animated.View style={[styles.dog, { width: photo, height: photo, borderRadius: photo / 2 }, dog]}>
          <Image source={SAD_DOG} style={StyleSheet.absoluteFill} contentFit="cover" />
        </Animated.View>
      </View>
      <View style={styles.cards}>
        {worries.map((w, i) => (
          <SceneCard key={w.title} t={t} from={0.12 + i * 0.08} icon={w.icon} tone="red" title={w.title} sub={w.sub} compact={compact} />
        ))}
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// 5 · Owner Club: the gold seal, a calendar of free Pet Sitters, the fees and the priority.
// ---------------------------------------------------------------------------

/** Free Pet Sitters per day in the mini calendar (darker = more free), with a chosen period. */
const CAL = [2, 3, 3, 3, 3, 2, 1, 1, 2, 2, 1, 2, 3, 3];
const CHOSEN = [2, 3, 4];
const levels = () => [colors.surface, colors.plannerFree1, colors.plannerFree2, colors.plannerFree3];

function Seal({ t, icon, small }: { t: SharedValue<number>; icon: IconName; small?: boolean }) {
  const style = useAnimatedStyle(() => popStyle(t.value, 0, 0.16));
  return (
    <Animated.View style={[styles.seal, small ? styles.sealSmall : null, style]}>
      <Icon name={icon} size={small ? 24 : 34} color="textInverse" />
    </Animated.View>
  );
}

function Day({ t, index, level, chosen }: { t: SharedValue<number>; index: number; level: number; chosen: boolean }) {
  const style = useAnimatedStyle(() => {
    const p = step(t.value, 0.12 + index * 0.02, 0.2 + index * 0.02);
    const pick = chosen ? step(t.value, 0.5, 0.62) : 0;
    return { opacity: p, borderColor: pick > 0.5 ? colors.accent : 'transparent' };
  });
  return (
    <Animated.View style={[styles.day, { backgroundColor: levels()[level] }, style]}>
      <Text variant="caption" color={level === 3 ? 'textInverse' : 'text'} raw>
        {String(7 + index)}
      </Text>
    </Animated.View>
  );
}

export function ClubScene({ active, width, height }: SceneProps) {
  const t = useOnce(active, 2800);
  return (
    <View style={[styles.stage, styles.column, { width, height }]} pointerEvents="none">
      <Seal t={t} icon="mci:crown" small={height < 260} />
      <View style={styles.calendar} testID="intro-club-calendar">
        {CAL.map((level, i) => (
          <Day key={i} t={t} index={i} level={level} chosen={CHOSEN.includes(i)} />
        ))}
      </View>
      <SceneCard t={t} from={0.55} icon="mci:percent" tone="gold" title="1 % de frais au lieu de 5 %" sub="5 fois moins sur chaque mission" compact={height < 330} />
      <SceneCard t={t} from={0.65} icon="mci:star" tone="gold" title="Demandes prioritaires et alertes" sub="Vos favoris libres ? Vous le savez." compact={height < 330} />
    </View>
  );
}

// ---------------------------------------------------------------------------
// 6 · 4PetsGo Pro: the gold seal on forest, and what Pro gives a Pet Sitter.
// ---------------------------------------------------------------------------

export function ProScene({ active, width, height }: SceneProps) {
  const t = useOnce(active, 2400);
  return (
    <View style={[styles.stage, styles.column, { width, height }]} pointerEvents="none">
      <Seal t={t} icon="mci:check-decagram" small={height < 260} />
      <SceneCard t={t} from={0.2} icon="mci:percent" tone="green" title="0 % de commission" sub="Tout ce que vous négociez est pour vous" compact={height < 330} />
      <SceneCard t={t} from={0.3} icon="mci:chart-box-outline" tone="green" title="Statistiques complètes" sub="Et la demande dans votre zone" compact={height < 330} />
      <SceneCard t={t} from={0.4} icon="mci:calendar-star" tone="green" title="Agenda Pro et « En avant »" sub="Plusieurs visites par jour, en tête de recherche" compact={height < 330} />
    </View>
  );
}

const styles = themedStyles(() => ({
  flex: { flex: 1 },
  bold: { fontWeight: '700' },
  stage: { position: 'relative', alignItems: 'center' },
  column: { justifyContent: 'center', gap: spacing.sm },
  card: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    ...shadow.card,
  },
  cardIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  cardIconSmall: { width: 28, height: 28, borderRadius: 14 },
  petBubble: { position: 'absolute', overflow: 'hidden', borderWidth: 4, borderColor: colors.surface, ...shadow.floating },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 3,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    ...shadow.card,
  },
  plane: { position: 'absolute', top: 0, left: 0, zIndex: 0 },
  planeBlur: { filter: 'blur(2px)' } as object,
  dogRow: { alignItems: 'center', gap: spacing.sm + 2, marginTop: spacing.md, zIndex: 1 },
  dog: { overflow: 'hidden', borderWidth: 4, borderColor: colors.surface, ...shadow.floating },
  say: {
    maxWidth: 280,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    ...shadow.card,
  },
  sayTail: { position: 'absolute', bottom: -6, alignSelf: 'center', width: 12, height: 12, backgroundColor: colors.surface, transform: [{ rotate: '45deg' }] },
  cards: { width: '100%', gap: spacing.sm, marginTop: spacing.sm, zIndex: 1 },
  seal: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.accent,
    borderWidth: 4,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.floating,
  },
  sealSmall: { width: 48, height: 48, borderRadius: 24, borderWidth: 3 },
  calendar: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    padding: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    ...shadow.card,
  },
  day: { width: '12.9%', height: 26, borderRadius: 7, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
}));

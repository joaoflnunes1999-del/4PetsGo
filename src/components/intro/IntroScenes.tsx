import { Image } from 'expo-image';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { Icon, Text } from '@/components/ui';
import { DEMO_SITTER_PHOTOS } from '@/features/sitters/demoSitterPhotos';
import { colors, radius, shadow, spacing, themedStyles } from '@/theme';

import { playLoop, step } from './timeline';

/**
 * Motion scenes of the showcase pages (01/12/2026), built with Reanimated: each one replays a short
 * looping story while its page is on screen, and rests on a still frame with "Reduce motion".
 * Each scene is self-contained, so a Lottie animation can replace it later without touching the pages.
 */
type SceneProps = { active: boolean; width: number; height: number };

const COIN = require('@/assets/images/paw-coin.png');
/** « Première nuit »: a cat fast asleep (Unsplash, assets/images/tips/CREDITS.md; founder's request, 06/12/2026). */
const FIRST_NIGHT = require('@/assets/images/tips/sleeping-cat.jpg');
/** Pain page: a sad cavalier waiting, head on its paws (Unsplash, see assets/images/CREDITS.md). */
const SAD_DOG = require('@/assets/images/sad-dog.jpg');

/** Timeline shared by a scene: plays while the page is shown, stops otherwise. */
function useTimeline(active: boolean, ms: number, rest: number) {
  const t = useSharedValue(rest);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (active) playLoop(t, ms, reduced, rest);
    else {
      cancelAnimation(t);
      t.value = rest;
    }
  }, [active, ms, reduced, rest, t]);
  return t;
}

/** Fade the whole story out at the very end of each loop, so the replay starts clean. */
const loopFade = (t: number) => {
  'worklet';
  return 1 - step(t, 0.93, 1);
};

/** Drop-in with a small overshoot (pins, chips). */
const dropIn = (p: number) => {
  'worklet';
  return {
    opacity: interpolate(p, [0, 0.4], [0, 1], 'clamp'),
    transform: [{ translateY: interpolate(p, [0, 0.7, 1], [-46, 5, 0]) }, { scale: interpolate(p, [0, 0.7, 1], [0.6, 1.06, 1]) }],
  };
};

/** Pop with a small overshoot (badges, agreement pill). */
const popIn = (p: number) => {
  'worklet';
  return { opacity: interpolate(p, [0, 0.3], [0, 1], 'clamp'), transform: [{ scale: interpolate(p, [0, 0.7, 1], [0.4, 1.08, 1]) }] };
};

// ---------------------------------------------------------------------------
// 0 · The pain: you are leaving… and your pet? The worries pile up around him.
// ---------------------------------------------------------------------------

const WORRIES = [
  { icon: 'mci:home-alert', text: 'Pension bruyante et stressante' },
  { icon: 'mci:account-question', text: 'Proches pas toujours disponibles' },
  { icon: 'mci:cellphone-off', text: 'Aucune nouvelle pendant le séjour' },
  { icon: 'mci:cash-remove', text: 'Prix flous, mauvaises surprises' },
] as const;

function Worry({ t, index, icon, text }: { t: SharedValue<number>; index: number; icon: (typeof WORRIES)[number]['icon']; text: string }) {
  const from = 0.22 + index * 0.11;
  const side = index % 2 ? 1 : -1;
  const style = useAnimatedStyle(() => {
    const p = step(t.value, from, from + 0.12);
    return {
      opacity: interpolate(p, [0, 0.4], [0, 1], 'clamp') * loopFade(t.value),
      transform: [
        { translateX: interpolate(p, [0, 0.75, 1], [side * 70, -side * 4, 0]) },
        { rotate: `${interpolate(p, [0, 1], [side * 6, side * 1.2])}deg` },
      ],
    };
  });
  return (
    <Animated.View style={[styles.worry, style]}>
      <View style={styles.worryIcon}>
        <Icon name={icon} size={18} color={colors.danger} />
      </View>
      <Text variant="callout" numberOfLines={1} style={styles.flex}>
        {text}
      </Text>
    </Animated.View>
  );
}

/** Take-off path of the plane, in parts of the scene: runway on the left, climb to the top right. */
const FLIGHT = [
  [-0.12, 0.36],
  [0.32, 0.37],
  [0.62, 0.2],
  [1.12, -0.06],
] as const;
/** Heading of the airplane glyph at rest (it points up): turn it so the nose follows the path. */
const GLYPH_HEADING = -90;
/** Contrail puffs, as a lag behind the plane on the same path. */
const TRAIL = [0.035, 0.07, 0.105, 0.14, 0.175] as const;

/** Position, heading, size and opacity of the plane (or a trail puff, `lag` behind) at take-off progress `p`. */
function planeFrame(p: number, width: number, height: number, lag: number) {
  'worklet';
  // Rolling then accelerating: slow start, fast climb (ease-in), then steady.
  const e = Math.max(0, Math.min(1, (p < 0.55 ? 1.45 * p * p : 0.44 + (p - 0.55) * 1.24) - lag));
  const u = 1 - e;
  const bx = (i: number) => FLIGHT[i][0];
  const by = (i: number) => FLIGHT[i][1];
  const x = (u * u * u * bx(0) + 3 * u * u * e * bx(1) + 3 * u * e * e * bx(2) + e * e * e * bx(3)) * width;
  const y = (u * u * u * by(0) + 3 * u * u * e * by(1) + 3 * u * e * e * by(2) + e * e * e * by(3)) * height;
  const dx = (3 * u * u * (bx(1) - bx(0)) + 6 * u * e * (bx(2) - bx(1)) + 3 * e * e * (bx(3) - bx(2))) * width;
  const dy = (3 * u * u * (by(1) - by(0)) + 6 * u * e * (by(2) - by(1)) + 3 * e * e * (by(3) - by(2))) * height;
  const heading = (Math.atan2(dy, dx) * 180) / Math.PI - GLYPH_HEADING;
  const scale = interpolate(e, [0, 0.35, 1], [1, 1, 0.55]);
  const fade = interpolate(p, [0, 0.06, 0.82, 1], [0, 1, 1, 0], 'clamp');
  return {
    opacity: lag ? fade * interpolate(lag, [0, 0.2], [0.55, 0], 'clamp') * (e > 0.02 ? 1 : 0) : fade,
    transform: [{ translateX: x - 15 }, { translateY: y - 15 }, { rotate: `${heading}deg` }, { scale: lag ? scale * 0.42 * (1 - lag * 2) : scale }],
  };
}

function Trail({ t, lag, width, height }: { t: SharedValue<number>; lag: number; width: number; height: number }) {
  const style = useAnimatedStyle(() => planeFrame(step(t.value, 0.02, 0.5), width, height, lag));
  return <Animated.View style={[styles.puff, style]} />;
}

export function PainScene({ active, width, height }: SceneProps) {
  const t = useTimeline(active, 6400, 0.9);
  const photoSize = Math.min(104, height * 0.26);
  // The pet looks up, a little worried: a slow wobble; the plane crosses the sky as you leave.
  const pet = useAnimatedStyle(() => ({
    opacity: step(t.value, 0, 0.08),
    transform: [{ rotate: `${Math.sin(t.value * Math.PI * 6) * 3}deg` }, { scale: interpolate(step(t.value, 0, 0.1), [0, 1], [0.85, 1]) }],
  }));
  // The plane takes off for real: it rolls slowly, speeds up, lifts along a curve (nose following the path),
  // grows smaller as it climbs away and leaves a fading trail. Every frame comes from one Bézier curve.
  const plane = useAnimatedStyle(() => planeFrame(step(t.value, 0.02, 0.5), width, height, 0));
  const question = useAnimatedStyle(() => {
    const p = popIn(step(t.value, 0.14, 0.24));
    return { ...p, opacity: p.opacity * loopFade(t.value), transform: [...p.transform, { translateY: Math.sin(t.value * Math.PI * 8) * 3 }] };
  });

  return (
    <View style={[styles.stage, { width, height }]} pointerEvents="none">
      {TRAIL.map((lag) => (
        <Trail key={lag} t={t} lag={lag} width={width} height={height} />
      ))}
      <Animated.View style={[styles.plane, plane]}>
        <Icon name="mci:airplane" size={30} color={colors.textMuted} />
      </Animated.View>
      <View style={[styles.petWrap, { top: height * 0.04, left: (width - photoSize) / 2, width: photoSize, height: photoSize }]}>
        <Animated.View style={[styles.petPhoto, { borderRadius: photoSize / 2 }, pet]}>
          <Image source={SAD_DOG} style={StyleSheet.absoluteFill} contentFit="cover" />
        </Animated.View>
        <View style={styles.suitcase}>
          <Icon name="mci:bag-suitcase" size={18} color={colors.text} />
        </View>
        <Animated.View style={[styles.question, question]}>
          <Text variant="title" color="textInverse">
            ?
          </Text>
        </Animated.View>
      </View>
      <View style={[styles.worries, { top: height * 0.04 + photoSize + spacing.md }]}>
        {WORRIES.map((w, i) => (
          <Worry key={w.text} t={t} index={i} icon={w.icon} text={w.text} />
        ))}
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// 1 · Trusted sitters nearby: paw pins land around you on a map.
// ---------------------------------------------------------------------------

function SitterPin({ t, from, photo, x, y }: { t: SharedValue<number>; from: number; photo: number; x: number; y: number }) {
  const style = useAnimatedStyle(() => {
    const d = dropIn(step(t.value, from, from + 0.16));
    return { ...d, opacity: d.opacity * loopFade(t.value) };
  });
  return (
    <Animated.View style={[styles.pin, { left: x - 32, top: y - 32 }, style]}>
      <Image source={photo} style={styles.pinPhoto} contentFit="cover" />
      <View style={styles.pinBadge}>
        <Icon name="mci:paw" size={12} color={colors.textInverse} />
      </View>
    </Animated.View>
  );
}

export function TrustScene({ active, width, height }: SceneProps) {
  const t = useTimeline(active, 5200, 0.6);
  const ripple = useSharedValue(0);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (active && !reduced) ripple.value = withRepeat(withTiming(1, { duration: 1800, easing: Easing.out(Easing.quad) }), -1, false);
    else cancelAnimation(ripple);
  }, [active, reduced, ripple]);

  const ring = useAnimatedStyle(() => ({ opacity: 0.5 * (1 - ripple.value), transform: [{ scale: 1 + ripple.value * 2.6 }] }));
  const verified = useAnimatedStyle(() => {
    const p = popIn(step(t.value, 0.42, 0.55));
    return { ...p, opacity: p.opacity * loopFade(t.value) };
  });
  const rating = useAnimatedStyle(() => ({
    opacity: step(t.value, 0.5, 0.6) * loopFade(t.value),
    transform: [{ translateY: Math.sin(t.value * Math.PI * 4) * 4 }],
  }));

  const cx = width * 0.44;
  const cy = height * 0.48;
  return (
    <View style={[styles.mapCard, { width, height }]} pointerEvents="none">
      {/* Schematic streets */}
      <View style={[styles.road, { top: height * 0.3, left: 0, right: 0, height: 10 }]} />
      <View style={[styles.road, { top: height * 0.7, left: 0, right: 0, height: 6 }]} />
      <View style={[styles.road, { left: width * 0.3, top: 0, bottom: 0, width: 8 }]} />
      <View style={[styles.road, { left: width * 0.76, top: 0, bottom: 0, width: 6 }]} />
      <View style={[styles.park, { left: width * 0.06, top: height * 0.76, width: width * 0.22, height: height * 0.18 }]} />

      <Animated.View style={[styles.ring, { left: cx - 14, top: cy - 14 }, ring]} />
      <View style={[styles.meDot, { left: cx - 9, top: cy - 9 }]} />

      <SitterPin t={t} from={0.04} photo={DEMO_SITTER_PHOTOS['sitter-ines']} x={width * 0.2} y={height * 0.24} />
      <SitterPin t={t} from={0.14} photo={DEMO_SITTER_PHOTOS['sitter-marc']} x={width * 0.72} y={height * 0.2} />
      <SitterPin t={t} from={0.24} photo={DEMO_SITTER_PHOTOS['sitter-lea']} x={width * 0.66} y={height * 0.66} />

      <Animated.View style={[styles.chip, { left: spacing.lg, bottom: spacing.lg }, verified]}>
        <View style={styles.checkDot}>
          <Icon name="check" size={12} color={colors.textInverse} />
        </View>
        <Text variant="badge">Identité vérifiée</Text>
      </Animated.View>
      <Animated.View style={[styles.chip, { right: spacing.lg, top: height * 0.38 }, rating]}>
        <Icon name="mci:star" size={14} color={colors.accent} />
        <Text variant="badge">4,9</Text>
      </Animated.View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// 2 · The fair price, set together: two offers meet in an agreement.
// ---------------------------------------------------------------------------

function Coin({ t, from, x }: { t: SharedValue<number>; from: number; x: number }) {
  const style = useAnimatedStyle(() => {
    const p = step(t.value, from, from + 0.22);
    return { opacity: interpolate(p, [0, 0.2, 0.8, 1], [0, 1, 1, 0]), transform: [{ translateY: -70 * p }, { rotate: `${p * 40}deg` }] };
  });
  return <Animated.Image source={COIN} style={[styles.coin, { left: x }, style]} />;
}

export function PriceScene({ active, width, height }: SceneProps) {
  const t = useTimeline(active, 5200, 0.7);
  const owner = useAnimatedStyle(() => {
    const p = step(t.value, 0.02, 0.16);
    const meet = step(t.value, 0.4, 0.55);
    return {
      opacity: interpolate(p, [0, 1], [0, 1]) * (1 - 0.6 * meet) * loopFade(t.value),
      transform: [{ translateX: interpolate(p, [0, 1], [-60, 0]) + meet * 18 }, { scale: 1 - 0.08 * meet }],
    };
  });
  const sitter = useAnimatedStyle(() => {
    const p = step(t.value, 0.18, 0.32);
    const meet = step(t.value, 0.4, 0.55);
    return {
      opacity: interpolate(p, [0, 1], [0, 1]) * (1 - 0.6 * meet) * loopFade(t.value),
      transform: [{ translateX: interpolate(p, [0, 1], [60, 0]) - meet * 18 }, { scale: 1 - 0.08 * meet }],
    };
  });
  const deal = useAnimatedStyle(() => {
    const p = popIn(step(t.value, 0.5, 0.64));
    return { ...p, opacity: p.opacity * loopFade(t.value) };
  });

  return (
    <View style={[styles.stage, { width, height }]} pointerEvents="none">
      <Animated.View style={[styles.bubble, styles.bubbleLeft, { top: height * 0.12 }, owner]}>
        <View style={styles.avatarInitial}>
          <Icon name="mci:paw" size={18} color={colors.primary} />
        </View>
        <View>
          <Text variant="caption" color="textMuted">
            Votre offre
          </Text>
          <Text variant="displayS">120 €</Text>
        </View>
      </Animated.View>
      <Animated.View style={[styles.bubble, styles.bubbleRight, { top: height * 0.34 }, sitter]}>
        <View>
          <Text variant="caption" color="textMuted" align="right">
            Contre-proposition
          </Text>
          <Text variant="displayS" align="right">
            140 €
          </Text>
        </View>
        <Image source={DEMO_SITTER_PHOTOS['sitter-ines']} style={styles.bubblePhoto} contentFit="cover" />
      </Animated.View>
      <Animated.View style={[styles.deal, { top: height * 0.6, alignSelf: 'center' }, deal]}>
        <View style={styles.dealCheck}>
          <Icon name="check" size={16} color={colors.action} />
        </View>
        <Text variant="title" color="textInverse">
          Accord · 130 €
        </Text>
      </Animated.View>
      <Coin t={t} from={0.62} x={width * 0.3} />
      <Coin t={t} from={0.66} x={width * 0.5} />
      <Coin t={t} from={0.7} x={width * 0.64} />
    </View>
  );
}

// ---------------------------------------------------------------------------
// 3 · News at every step: the first-night report, a photo, hearts and Paw Points.
// ---------------------------------------------------------------------------

function Heart({ t, from, x, bottom }: { t: SharedValue<number>; from: number; x: number; bottom: number }) {
  const style = useAnimatedStyle(() => {
    const p = step(t.value, from, from + 0.3);
    return {
      opacity: interpolate(p, [0, 0.15, 0.75, 1], [0, 1, 1, 0]),
      transform: [{ translateY: -90 * p }, { translateX: Math.sin(p * Math.PI * 2) * 8 }, { scale: interpolate(p, [0, 0.3, 1], [0.4, 1.1, 0.9]) }],
    };
  });
  return (
    <Animated.View style={[styles.heart, { left: x, bottom }, style]}>
      <Icon name="mci:heart" size={22} color={colors.favorite} />
    </Animated.View>
  );
}

export function NewsScene({ active, width, height }: SceneProps) {
  const t = useTimeline(active, 5600, 0.8);
  const photo = useAnimatedStyle(() => ({ transform: [{ scale: interpolate(t.value, [0, 0.7], [1.14, 1], 'clamp') }] }));
  const report = useAnimatedStyle(() => {
    const p = step(t.value, 0.14, 0.3);
    return { opacity: p * loopFade(t.value), transform: [{ translateY: interpolate(p, [0, 0.8, 1], [50, -4, 0]) }] };
  });
  const reward = useAnimatedStyle(() => {
    const p = popIn(step(t.value, 0.52, 0.64));
    return { ...p, opacity: p.opacity * loopFade(t.value) };
  });
  const cardW = Math.min(width * 0.78, 300);

  return (
    <View style={[styles.stage, { width, height }]} pointerEvents="none">
      <View style={[styles.photoCard, { width: cardW, height: height * 0.86, left: (width - cardW) / 2, top: height * 0.06 }]}>
        <Animated.View style={[StyleSheet.absoluteFill, photo]}>
          <Image source={FIRST_NIGHT} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="center" />
        </Animated.View>
        <Animated.View style={[styles.report, report]}>
          <View style={styles.reportIcon}>
            <Icon name="mci:weather-night" size={18} color={colors.primary} />
          </View>
          <View style={styles.flex}>
            <Text variant="bodyStrong" numberOfLines={1}>
              Première nuit
            </Text>
            <Text variant="caption" color="textMuted" numberOfLines={1}>
              Pistache a bien dormi
            </Text>
          </View>
          <View style={styles.checkDot}>
            <Icon name="check" size={12} color={colors.textInverse} />
          </View>
        </Animated.View>
      </View>
      {/* Hearts float up from above the report card, over the photo. */}
      <Heart t={t} from={0.34} x={width * 0.36} bottom={height * 0.36} />
      <Heart t={t} from={0.4} x={width * 0.52} bottom={height * 0.34} />
      <Heart t={t} from={0.46} x={width * 0.62} bottom={height * 0.38} />
      <Heart t={t} from={0.52} x={width * 0.44} bottom={height * 0.35} />
      <Animated.View style={[styles.chip, { right: (width - cardW) / 2 - spacing.md, top: height * 0.02 }, reward]}>
        <Image source={COIN} style={styles.coinSmall} />
        <Text variant="badge">+10 Paw Points</Text>
      </Animated.View>
    </View>
  );
}

const styles = themedStyles(() => ({
  flex: { flex: 1 },
  stage: { position: 'relative' },
  mapCard: { borderRadius: radius.xl, backgroundColor: colors.mapLand, overflow: 'hidden' },
  road: { position: 'absolute', backgroundColor: colors.mapRoad },
  park: { position: 'absolute', backgroundColor: colors.mapPark, borderRadius: radius.lg },
  meDot: { position: 'absolute', width: 18, height: 18, borderRadius: 9, backgroundColor: colors.meDot, borderWidth: 3, borderColor: colors.surface },
  ring: { position: 'absolute', width: 28, height: 28, borderRadius: 14, backgroundColor: colors.meDot },
  pin: { position: 'absolute', width: 64, height: 64, borderRadius: 32, borderWidth: 3, borderColor: colors.surface, ...shadow.floating },
  pinPhoto: { width: '100%', height: '100%', borderRadius: 32 },
  pinBadge: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.mapPin,
    borderWidth: 2,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chip: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    ...shadow.floating,
  },
  checkDot: { width: 20, height: 20, borderRadius: 10, backgroundColor: colors.success, alignItems: 'center', justifyContent: 'center' },
  bubble: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.xl,
    ...shadow.floating,
  },
  bubbleLeft: { left: spacing.md, backgroundColor: colors.surface, borderTopLeftRadius: radius.xs },
  bubbleRight: { right: spacing.md, backgroundColor: colors.bubbleOwn, borderTopRightRadius: radius.xs },
  avatarInitial: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  bubblePhoto: { width: 40, height: 40, borderRadius: 20 },
  deal: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.action,
    ...shadow.floating,
  },
  dealCheck: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  coin: { position: 'absolute', bottom: 24, width: 30, height: 30 },
  coinSmall: { width: 18, height: 18 },
  photoCard: { position: 'absolute', borderRadius: radius.xl, overflow: 'hidden', backgroundColor: colors.surface, ...shadow.floating },
  report: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    bottom: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  reportIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  heart: { position: 'absolute' },
  plane: { position: 'absolute', top: 0, left: 0 },
  puff: { position: 'absolute', top: 0, left: 0, width: 30, height: 30, alignItems: 'center', justifyContent: 'center', borderRadius: 15, backgroundColor: colors.surface },
  petWrap: { position: 'absolute' },
  petPhoto: { width: '100%', height: '100%', overflow: 'hidden', borderWidth: 4, borderColor: colors.surface, ...shadow.floating },
  suitcase: {
    position: 'absolute',
    right: -6,
    bottom: 2,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.floating,
  },
  question: {
    position: 'absolute',
    left: -14,
    top: -6,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.action,
    alignItems: 'center',
    justifyContent: 'center',
  },
  worries: { position: 'absolute', left: spacing.sm, right: spacing.sm, gap: spacing.xs + 2 },
  worry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  worryIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.dangerSoft, alignItems: 'center', justifyContent: 'center' },
}));

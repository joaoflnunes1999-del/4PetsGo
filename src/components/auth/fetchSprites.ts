import type { ImageSourcePropType } from 'react-native';

/**
 * The beagle's photos for the sign-in screen's game (Canva AI, cut out, never retouched; 224 × 168, shown at 112 × 84,
 * feet at y 81). `…0` mouth empty, `…1` biting the ball. Side photos face right and are mirrored to face left.
 */
export const SIDE: Record<string, ImageSourcePropType> = {
  stand0: require('@/assets/images/dog/stand0.webp'),
  stand1: require('@/assets/images/dog/stand1.webp'),
  run10: require('@/assets/images/dog/run10.webp'),
  run11: require('@/assets/images/dog/run11.webp'),
  run20: require('@/assets/images/dog/run20.webp'),
  run21: require('@/assets/images/dog/run21.webp'),
  run30: require('@/assets/images/dog/run30.webp'),
  run31: require('@/assets/images/dog/run31.webp'),
  run40: require('@/assets/images/dog/run40.webp'),
  run41: require('@/assets/images/dog/run41.webp'),
  walk10: require('@/assets/images/dog/walk10.webp'),
  walk11: require('@/assets/images/dog/walk11.webp'),
  walk20: require('@/assets/images/dog/walk20.webp'),
  walk21: require('@/assets/images/dog/walk21.webp'),
  walkS0: require('@/assets/images/dog/stand0.webp'),
  walkS1: require('@/assets/images/dog/stand1.webp'),
  sit0: require('@/assets/images/dog/sit0.webp'),
  sit1: require('@/assets/images/dog/sit1.webp'),
  sitdown0: require('@/assets/images/dog/sitdown0.webp'),
  sitdown1: require('@/assets/images/dog/sitdown1.webp'),
  rear0: require('@/assets/images/dog/rear0.webp'),
  rear1: require('@/assets/images/dog/rear1.webp'),
  wall0: require('@/assets/images/dog/wall0.webp'),
  wall1: require('@/assets/images/dog/wall1.webp'),
  pick0: require('@/assets/images/dog/pick0.webp'),
  pick1: require('@/assets/images/dog/pick1.webp'),
  brake1: require('@/assets/images/dog/brake1.webp'),
  jump0: require('@/assets/images/dog/jump0.webp'),
  jump1: require('@/assets/images/dog/jump1.webp'),
};

/** Shown larger, from the feet: standing on its hind legs and the hop look small otherwise (founder's requests). */
export const SIDE_SCALE: Record<string, number> = { rear: 1.15, jump: 1.35 };

type TurnPhoto = { source: ImageSourcePropType; mirror?: boolean };
const t = (source: ImageSourcePropType, mirror?: boolean): TurnPhoto => ({ source, mirror });
const T161 = require('@/assets/images/dog/t161.webp');
const T171 = require('@/assets/images/dog/t171.webp');
const T91 = require('@/assets/images/dog/t91.webp');
const T101 = require('@/assets/images/dog/t101.webp');

/** Turn photos, frame → [mouth empty, with the ball]; the calm turn at home only exists with the ball. */
export const TURN_PHOTOS: Record<number, [TurnPhoto | null, TurnPhoto]> = {
  1: [t(require('@/assets/images/dog/t10.webp')), t(require('@/assets/images/dog/t11.webp'))],
  2: [t(require('@/assets/images/dog/t20.webp')), t(require('@/assets/images/dog/t21.webp'))],
  3: [t(require('@/assets/images/dog/t30.webp')), t(require('@/assets/images/dog/t31.webp'))],
  4: [t(require('@/assets/images/dog/t40.webp')), t(require('@/assets/images/dog/t41.webp'))],
  5: [t(require('@/assets/images/dog/t50.webp')), t(require('@/assets/images/dog/t51.webp'))],
  6: [t(require('@/assets/images/dog/t60.webp')), t(require('@/assets/images/dog/t61.webp'))],
  7: [t(require('@/assets/images/dog/t70.webp')), t(require('@/assets/images/dog/t71.webp'))],
  9: [null, t(T91)],
  10: [null, t(T101)],
  11: [null, t(T91, true)],
  12: [t(require('@/assets/images/dog/t120.webp')), t(require('@/assets/images/dog/t121.webp'))],
  13: [t(require('@/assets/images/dog/t130.webp')), t(require('@/assets/images/dog/t131.webp'))],
  14: [t(require('@/assets/images/dog/t140.webp')), t(require('@/assets/images/dog/t141.webp'))],
  15: [t(require('@/assets/images/dog/t150.webp')), t(require('@/assets/images/dog/t151.webp'))],
  16: [null, t(T161, true)],
  17: [null, t(T171, true)],
  18: [null, t(T101, true)],
  19: [null, t(require('@/assets/images/dog/t191.webp'), true)],
  20: [null, t(T171)],
  21: [null, t(T161)],
};

export const BALL = require('@/assets/images/dog/ball.webp');

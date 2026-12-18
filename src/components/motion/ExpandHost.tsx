import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Dimensions, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { isRect, lerpRect, type Rect } from '@/features/motion/expand';
import { colors, radius, themedStyles } from '@/theme';

/**
 * UX law 2 (founder's plan of 02/12/2026): "grow the element instead of changing screen". A tapped photo or card
 * grows from where it is to where the next screen shows it, and the screen appears underneath; closing a photo
 * shrinks it back into its tile. One overlay above the whole app (mounted once in the root layout); screens call
 * `expandFrom` / `collapseTo`. With "Reduce motion" (or an unmeasured element) they just navigate.
 */
export type Expansion = {
  from: Rect;
  to: Rect;
  /** Photo shown in the moving shape (cover). Without it, a plain surface (a card opening into a page). */
  image?: string;
  color?: string;
  radiusFrom?: number;
  radiusTo?: number;
  /** Dark veil behind (the photo viewer's background), fading in on open, out on close. */
  backdrop?: 'in' | 'out';
  /** Called when the new screen should be shown (open: near the end; close: at once). */
  go: () => void;
  goAt?: number;
};

const OPEN_MS = 360;
let show: ((e: Expansion) => void) | undefined;
let reducedMotion = false;
const origins = new Map<string, Rect>();

/** Measures an element in window coordinates (undefined if it cannot be measured). */
export function measure(node: unknown): Promise<Rect | undefined> {
  const n = node as { measureInWindow?: (cb: (x: number, y: number, w: number, h: number) => void) => void } | null;
  if (!n?.measureInWindow) return Promise.resolve(undefined);
  return new Promise((resolve) => {
    n.measureInWindow!((x, y, width, height) => resolve(isRect({ x, y, width, height }) ? { x, y, width, height } : undefined));
    setTimeout(() => resolve(undefined), 120);
  });
}

/** Plays an expansion, or simply navigates when motion is off or the start is unknown. */
export function expand(e: Omit<Expansion, 'from'> & { from?: Rect }): void {
  if (!show || reducedMotion || !e.from) {
    e.go();
    return;
  }
  show(e as Expansion);
}

/** Remembers where an element (a photo tile) was, to shrink back into it later. */
export const rememberOrigin = (key: string, rect: Rect | undefined) => rect && origins.set(key, rect);
export const originOf = (key: string) => origins.get(key);

export function ExpandHost() {
  const { width, height } = useWindowDimensions();
  const [current, setCurrent] = useState<Expansion>();
  const p = useSharedValue(0);
  const fade = useSharedValue(1);

  useEffect(() => {
    show = (e) => {
      setCurrent(e);
      p.set(0);
      fade.set(1);
      p.set(withTiming(1, { duration: OPEN_MS, easing: Easing.bezier(0.2, 0.9, 0.1, 1) }));
      const goAt = e.backdrop === 'out' ? 0 : (e.goAt ?? 0.8) * OPEN_MS;
      const t1 = setTimeout(e.go, goAt);
      // Once the new screen sits under the shape (open) or the shape is back in its tile (close), it fades away.
      const t2 = setTimeout(() => fade.set(withTiming(0, { duration: 180 })), OPEN_MS + (e.backdrop === 'out' ? 0 : 140));
      const t3 = setTimeout(() => setCurrent(undefined), OPEN_MS + 360);
      return () => [t1, t2, t3].forEach(clearTimeout);
    };
    return () => {
      show = undefined;
    };
  }, [p, fade]);

  const from = current?.from;
  const to = current?.to;
  const rFrom = current?.radiusFrom ?? radius.lg;
  const rTo = current?.radiusTo ?? 0;
  // Motion rule 5: the shape is laid out once where it ends (`to`) and moved there by transforms only (translate +
  // scale), never by animating left / top / width / height. The photo inside is counter-scaled to stay undistorted
  // (uniform scale, cropped by the shape like "cover").
  const shape = useAnimatedStyle(() => {
    if (!from || !to) return { opacity: 0 };
    const r = lerpRect(from, to, p.get());
    const sx = r.width / to.width;
    const sy = r.height / to.height;
    const corner = rFrom + (rTo - rFrom) * p.get();
    return {
      opacity: fade.get(),
      borderRadius: corner / ((sx + sy) / 2),
      transform: [
        { translateX: r.x + r.width / 2 - (to.x + to.width / 2) },
        { translateY: r.y + r.height / 2 - (to.y + to.height / 2) },
        { scaleX: sx },
        { scaleY: sy },
      ],
    };
  });
  const photo = useAnimatedStyle(() => {
    if (!from || !to) return {};
    const r = lerpRect(from, to, p.get());
    const sx = r.width / to.width;
    const sy = r.height / to.height;
    const k = Math.max(sx, sy);
    return { transform: [{ scaleX: k / sx }, { scaleY: k / sy }] };
  });
  const veil = useAnimatedStyle(() => {
    if (!current?.backdrop) return { opacity: 0 };
    const v = current.backdrop === 'in' ? p.get() : 1 - p.get();
    return { opacity: v * fade.get() };
  });

  if (!current) return null;
  return (
    <View style={[StyleSheet.absoluteFill, styles.layer, { width, height }]} pointerEvents="none">
      {current.backdrop ? <Animated.View style={[StyleSheet.absoluteFill, styles.veil, veil]} /> : null}
      <Animated.View
        style={[styles.shape, { left: current.to.x, top: current.to.y, width: current.to.width, height: current.to.height, backgroundColor: current.color ?? colors.background }, shape]}>
        {current.image ? (
          <Animated.View style={[StyleSheet.absoluteFill, photo]}>
            <Image source={{ uri: current.image }} style={StyleSheet.absoluteFill} contentFit="cover" />
          </Animated.View>
        ) : null}
      </Animated.View>
    </View>
  );
}

/** Keeps the motion preference in step (the root layout passes Reanimated's reduced-motion flag). */
export function setExpandReducedMotion(reduced: boolean) {
  reducedMotion = reduced;
}

const styles = themedStyles(() => ({
  layer: { zIndex: 1000 },
  veil: { backgroundColor: colors.overlay },
  shape: { position: 'absolute', overflow: 'hidden' },
}));

/**
 * A tapped card opens its page by growing to the full screen (the page appears underneath). Takes the press event
 * (its element is measured) and the navigation to run.
 */
export async function openFromPress(event: { currentTarget?: unknown } | undefined, go: () => void): Promise<void> {
  if (!show || reducedMotion) {
    go();
    return;
  }
  const from = await measure(event?.currentTarget);
  const { width, height } = Dimensions.get('window');
  expand({ from, to: { x: 0, y: 0, width, height }, radiusFrom: radius.lg, radiusTo: 0, color: colors.background, goAt: 0.7, go });
}

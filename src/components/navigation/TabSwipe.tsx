import { LinearGradient } from 'expo-linear-gradient';
import { router, usePathname } from 'expo-router';
import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions, type GestureResponderEvent } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';

import { dragOffset, dragProgress, inSwipeZone, lockAxis, skyLayout, skyShift, swipeTarget, type Axis } from '@/features/navigation/tabSwipe';
import { gradients } from '@/theme';

export type SkyTab = { name: string; sky: string };

/** Soft spring that settles a tab (and its sky) after a swipe or a tap on the tab bar. */
const SETTLE = { damping: 22, stiffness: 170, mass: 0.9 } as const;

// Set by a horizontal scroller (banner, stories, map…) when a touch starts in it: that gesture stays its own.
let blocked = false;
/** For `onTouchStart` of anything that scrolls or pans sideways inside a tab: the swipe between tabs ignores it. */
export function blockTabSwipe() {
  blocked = true;
}

/** Finger position: the event's own on the iPhone, its first touch on the web (where the event has none). */
function point(e: GestureResponderEvent): { x: number; y: number } | undefined {
  const n = e.nativeEvent;
  const t = n.touches?.[0] ?? n.changedTouches?.[0];
  // Web: the screen coordinates of the finger (clientX), never coordinates relative to the moving content.
  const raw = (t as unknown as { clientX?: number; clientY?: number } | undefined) ?? undefined;
  const x = raw?.clientX ?? t?.pageX ?? n.pageX;
  const y = raw?.clientY ?? t?.pageY ?? n.pageY;
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : undefined;
}

const DragContext = createContext<SharedValue<number> | null>(null);

/** Wraps each tab screen (`screenLayout` of the tabs): the content follows the finger a little while swiping. */
export function TabScene({ children }: { children: ReactNode }) {
  const drag = useContext(DragContext);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: drag ? drag.get() : 0 }] }));
  return <Animated.View style={[styles.flex, style]}>{children}</Animated.View>;
}

/**
 * Swipe between the tabs and the sky behind them (founder's request of 16/12/2026). A swipe to the left opens the tab on
 * the right, a swipe to the right the tab on the left. One sky, wider than the screen, runs behind every tab: each tab
 * has its own colour at the top and the cream at the bottom is shared. While the finger moves, the sky slides slower
 * than the content (depth) and the colours melt into each other; on release a soft spring settles the tab. A tap on
 * the tab bar moves the sky the same way. Touches are only read (never captured), so vertical scrolling is untouched.
 */
export function TabSwipe({ tabs, bottomSpace, children }: { tabs: SkyTab[]; bottomSpace: number; children: ReactNode }) {
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const path = usePathname();
  const found = tabs.findIndex((t) => path === `/${t.name}` || path.startsWith(`/${t.name}/`));
  const index = Math.max(0, found);
  const count = tabs.length;

  const progress = useSharedValue(index);
  const drag = useSharedValue(0);
  useEffect(() => {
    progress.set(reduceMotion ? index : withSpring(index, SETTLE));
    drag.set(reduceMotion ? 0 : withSpring(0, SETTLE));
  }, [index, reduceMotion, progress, drag]);

  // `vx`: the finger's last speed (pt/s), handed to the release spring (motion rule 8).
  const gesture = useRef<{ x: number; y: number; t: number; axis: Axis; dx: number; vx: number; at: number } | null>(null);
  const onTouchStart = (e: GestureResponderEvent) => {
    const wasBlocked = blocked;
    blocked = false;
    const p = point(e);
    // Only in the bottom third above the tab bar, with one finger, outside a sideways scroller.
    gesture.current = !p || e.nativeEvent.touches.length > 1 || wasBlocked || !inSwipeZone(p.y, height, bottomSpace) ? null : { ...p, t: Date.now(), axis: undefined, dx: 0, vx: 0, at: Date.now() };
  };
  const onTouchMove = (e: GestureResponderEvent) => {
    const g = gesture.current;
    if (!g) return;
    const p = point(e);
    if (!p) return;
    const dx = p.x - g.x;
    const dy = p.y - g.y;
    if (!g.axis) g.axis = lockAxis(dx, dy);
    if (g.axis !== 'x') return;
    const now = Date.now();
    if (now > g.at) g.vx = ((dx - g.dx) / (now - g.at)) * 1000;
    g.at = now;
    g.dx = dx;
    progress.set(dragProgress(index, count, dx, width));
    drag.set(reduceMotion ? 0 : dragOffset(index, count, dx));
  };
  const onTouchEnd = () => {
    const g = gesture.current;
    gesture.current = null;
    if (!g || g.axis !== 'x') return;
    const target = swipeTarget(index, count, g.dx, Date.now() - g.t);
    const settleOn = target ?? index;
    // Motion rule 8: springs that carry on at the finger's speed (the page and the sky never stop dead on release).
    progress.set(reduceMotion ? settleOn : withSpring(settleOn, { ...SETTLE, velocity: -g.vx / width }));
    drag.set(reduceMotion ? 0 : withSpring(0, { ...SETTLE, velocity: g.vx }));
    if (target !== undefined) router.navigate(`/${tabs[target].name}` as never);
  };

  const { skyWidth, stops } = skyLayout(count, width);
  const skyStyle = useAnimatedStyle(() => ({ transform: [{ translateX: skyShift(progress.get(), width) }] }));
  const colors = tabs.map((t) => t.sky) as unknown as readonly [string, string, ...string[]];
  const locations = stops as unknown as readonly [number, number, ...number[]];

  return (
    <View style={styles.flex} onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd} onTouchCancel={onTouchEnd}>
      {/* The sky is wider than the screen: clipped, so the page itself never pans sideways. */}
      <View style={[StyleSheet.absoluteFill, styles.clip]} pointerEvents="none">
        <Animated.View style={[styles.sky, { width: skyWidth }, skyStyle]}>
          <LinearGradient colors={colors} locations={locations} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={StyleSheet.absoluteFill} />
        </Animated.View>
        <LinearGradient colors={gradients.tabSkyFade} locations={gradients.tabSkyStops} style={StyleSheet.absoluteFill} />
      </View>
      <DragContext.Provider value={drag}>{children}</DragContext.Provider>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  clip: { overflow: 'hidden' },
  sky: { position: 'absolute', top: 0, bottom: 0, left: 0 },
});

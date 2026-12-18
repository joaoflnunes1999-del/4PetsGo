import { router, usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

import { Icon } from '@/components/ui';
import { canSwipeBack, isBackSwipe, startsAtEdge, SWIPE_DISTANCE } from '@/features/navigation/edgeSwipe';
import { colors, shadow, themedStyles } from '@/theme';

/** Safari on the iPhone already goes back with this gesture (not once added to the Home Screen). */
function browserHasIt(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return ios && !standalone;
}

/**
 * Web app: a swipe from the left edge goes back to the previous page, as on the iPhone (founder's request of
 * 08/12/2026). A round arrow follows the finger. The iPhone app keeps the native gesture of its stack.
 */
export function EdgeSwipeBack() {
  const path = usePathname();
  const pathRef = useRef(path);
  useEffect(() => {
    pathRef.current = path;
  }, [path]);
  const x = useSharedValue(0);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (Platform.OS !== 'web' || browserHasIt()) return;
    let start: { x: number; y: number } | undefined;
    let dx = 0;
    let dy = 0;
    const onStart = (e: TouchEvent) => {
      const t = e.touches[0];
      start = e.touches.length === 1 && startsAtEdge(t.clientX) && canSwipeBack(pathRef.current) ? { x: t.clientX, y: t.clientY } : undefined;
      dx = dy = 0;
    };
    const onMove = (e: TouchEvent) => {
      if (!start) return;
      dx = e.touches[0].clientX - start.x;
      dy = e.touches[0].clientY - start.y;
      x.set(Math.max(0, Math.min(dx, SWIPE_DISTANCE * 1.4)));
    };
    const onEnd = () => {
      if (!start) return;
      start = undefined;
      // Motion rule 8: the arrow goes back with a spring (none with « Réduire les animations »).
      x.set(reduced ? 0 : withSpring(0, { damping: 20, stiffness: 260 }));
      if (isBackSwipe(dx, dy) && router.canGoBack()) router.back();
    };
    window.addEventListener('touchstart', onStart, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: true });
    window.addEventListener('touchend', onEnd);
    window.addEventListener('touchcancel', onEnd);
    return () => {
      window.removeEventListener('touchstart', onStart);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onEnd);
      window.removeEventListener('touchcancel', onEnd);
    };
  }, [x, reduced]);
  const arrow = useAnimatedStyle(() => ({
    opacity: Math.min(1, x.get() / SWIPE_DISTANCE),
    transform: [{ translateX: x.get() * 0.5 - 44 }, { scale: x.get() >= SWIPE_DISTANCE ? 1.1 : 1 }],
  }));
  if (Platform.OS !== 'web') return null;
  return (
    <Animated.View pointerEvents="none" style={[styles.arrow, arrow]}>
      <Icon name="chevron-left" size={24} />
    </Animated.View>
  );
}

const styles = themedStyles(() => ({
  arrow: {
    position: 'absolute',
    left: 0,
    top: '45%',
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
    ...shadow.card,
  },
}));

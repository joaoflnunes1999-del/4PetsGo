import { useEffect, useRef } from 'react';
import { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';

import { SHAKE_OFFSETS, SHAKE_STEP_MS, shouldShake } from '@/features/motion/shake';

/** Motion rule 2: a short sideways shake when an error appears or changes. "Reduce motion": none (the red stays). */
export function useShake(trigger: unknown) {
  const reduced = useReducedMotion();
  const x = useSharedValue(0);
  const previous = useRef(trigger);
  useEffect(() => {
    if (shouldShake(previous.current, trigger) && !reduced) {
      x.set(withSequence(...SHAKE_OFFSETS.map((v) => withTiming(v, { duration: SHAKE_STEP_MS }))));
    }
    previous.current = trigger;
  }, [trigger, reduced, x]);
  return useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
}

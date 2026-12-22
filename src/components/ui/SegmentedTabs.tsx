import { useEffect, useState, type ReactNode } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

import { blockTabSwipe } from '@/components/navigation/TabSwipe';
import { LENS_SPRING, lensStretch } from '@/features/motion/lens';
import { glass, layout, radius, spacing, themedStyles } from '@/theme';

import { ElasticRow } from './ElasticRow';
import { Glass } from './Glass';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';
import { Tappable } from './Tappable';

type Option<T extends string> = { value: T; label: string; icon?: IconName; trailing?: ReactNode; testID?: string };

type Props<T extends string> = {
  options: readonly Option<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Labels keep their width and the bar scrolls sideways (more tabs than the screen holds). */
  scrollable?: boolean;
  /** Labels without their icons (narrow screens). */
  compact?: boolean;
};

type Frame = { x: number; w: number };

/**
 * A glass bar of tabs (founder's request of 22/12/2026, plan approved the same day: glass only on bars and buttons,
 * like liquidglass.onemorethink.dev): the selection is a lens of clearer glass that travels to the tab touched with a
 * spring, stretching while it moves (motion rule 8), then settles. « Réduire les animations »: it jumps there.
 */
export function SegmentedTabs<T extends string>({ options, value, onChange, scrollable, compact }: Props<T>) {
  const reduced = useReducedMotion();
  const [frames, setFrames] = useState<Partial<Record<T, Frame>>>({});
  const x = useSharedValue(0);
  const w = useSharedValue(0);
  const target = useSharedValue(0);
  const frame = frames[value];

  useEffect(() => {
    if (!frame) return;
    target.set(frame.x);
    if (reduced || w.get() === 0) {
      x.set(frame.x);
      w.set(frame.w);
    } else {
      x.set(withSpring(frame.x, LENS_SPRING));
      w.set(withSpring(frame.w, LENS_SPRING));
    }
  }, [frame, reduced, target, w, x]);

  // Width is a layout fold of the lens (tabs of different widths), like the island: allowed by motion rule 5.
  const lens = useAnimatedStyle(() => ({
    width: w.value,
    opacity: w.value > 0 ? 1 : 0,
    transform: [{ translateX: x.value }, { scaleX: lensStretch(x.value, target.value, w.value) }],
  }));

  const measure = (v: T) => (e: LayoutChangeEvent) => {
    const { x: fx, width } = e.nativeEvent.layout;
    setFrames((f) => (f[v]?.x === fx && f[v]?.w === width ? f : { ...f, [v]: { x: fx, w: width } }));
  };

  const items = (
    <>
      <Animated.View style={[styles.lens, lens]} pointerEvents="none">
        <Glass radius={radius.pill} fill={glass.lens} />
      </Animated.View>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Tappable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={o.label}
            onPress={() => onChange(o.value)}
            onLayout={measure(o.value)}
            noSpring
            style={[styles.item, scrollable ? null : styles.itemFlex]}
            testID={o.testID}>
            {o.icon && !compact ? <Icon name={o.icon} size={16} color={active ? 'primary' : 'textMuted'} /> : null}
            <Text variant="callout" color={active ? 'primary' : 'textMuted'} numberOfLines={1} style={[styles.label, active ? styles.labelOn : null]}>
              {o.label}
            </Text>
            {o.trailing}
          </Tappable>
        );
      })}
    </>
  );

  if (scrollable) {
    return (
      <View style={styles.bleed}>
        <ElasticRow onTouchStart={blockTabSwipe} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scrollPad}>
          <View style={styles.bar} accessibilityRole="tablist">
            <Glass radius={radius.pill} />
            {items}
          </View>
        </ElasticRow>
      </View>
    );
  }
  return (
    <View style={[styles.bar, styles.full]} accessibilityRole="tablist">
      <Glass radius={radius.pill} />
      {items}
    </View>
  );
}

const PAD = 4;

const styles = themedStyles(() => ({
  bar: { flexDirection: 'row', alignItems: 'stretch', minHeight: 44, padding: PAD, borderRadius: radius.pill },
  full: { alignSelf: 'stretch' },
  // Runs edge to edge inside a padded screen so the next tab visibly peeks out.
  bleed: { marginHorizontal: -layout.screenPadding },
  scrollPad: { paddingHorizontal: layout.screenPadding, paddingVertical: spacing.xxs },
  lens: { position: 'absolute', top: PAD, bottom: PAD, left: 0, borderRadius: radius.pill },
  item: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, paddingHorizontal: spacing.md, minHeight: 36, minWidth: 0 },
  itemFlex: { flex: 1, flexBasis: 0, paddingHorizontal: spacing.xs },
  label: { fontWeight: '600', flexShrink: 1 },
  labelOn: { fontWeight: '700' },
}));

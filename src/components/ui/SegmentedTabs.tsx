import { useEffect, useRef, useState, type ReactNode } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

import { blockTabSwipe } from '@/components/navigation/TabSwipe';
import { edgeSprings, type Edges } from '@/features/motion/stretchTabs';
import { colors, layout, radius, shadow, spacing, themedStyles } from '@/theme';

import { ElasticRow } from './ElasticRow';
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

/**
 * Tabs whose indicator stretches (founder's request of 30/12/2026, mock-up approved; replaces the glass lens of
 * 22/12/2026): a light grey track and a white pill. Changing tab, the leading edge leaves first and the trailing edge
 * catches up, stretching the pill on the way; it can be redirected in mid-flight. The pill is a copy of the row,
 * clipped between its two edges, so a label darkens exactly under the edge passing over it. Clipping is done by two
 * nested containers that only translate (motion rule 5). « Réduire les animations »: it jumps there.
 */
export function SegmentedTabs<T extends string>({ options, value, onChange, scrollable, compact }: Props<T>) {
  const reduced = useReducedMotion();
  const [frames, setFrames] = useState<Partial<Record<T, { x: number; w: number }>>>({});
  const [width, setWidth] = useState(0);
  const left = useSharedValue(0);
  const right = useSharedValue(0);
  const placed = useRef<Edges | null>(null);
  const frame = frames[value];

  useEffect(() => {
    if (!frame || !width) return;
    const to = { left: frame.x, right: frame.x + frame.w };
    const from = placed.current;
    placed.current = to;
    if (reduced || !from) {
      left.set(to.left);
      right.set(to.right);
      return;
    }
    const springs = edgeSprings({ left: left.get(), right: right.get() }, to);
    left.set(withSpring(to.left, springs.left));
    right.set(withSpring(to.right, springs.right));
  }, [frame, width, reduced, left, right]);

  // Outer clip: its left edge follows `left`; inner clip: its right edge follows `right`. Each child moves back by
  // the same amount, so the row copy stays exactly over the real row.
  const clipL = useAnimatedStyle(() => ({ transform: [{ translateX: left.get() }] }));
  const backL = useAnimatedStyle(() => ({ transform: [{ translateX: -left.get() }] }));
  const clipR = useAnimatedStyle(() => ({ transform: [{ translateX: right.get() - width }] }));
  const backR = useAnimatedStyle(() => ({ transform: [{ translateX: width - right.get() }] }));

  const measure = (v: T) => (e: LayoutChangeEvent) => {
    const { x: fx, width: fw } = e.nativeEvent.layout;
    setFrames((f) => (f[v]?.x === fx && f[v]?.w === fw ? f : { ...f, [v]: { x: fx, w: fw } }));
  };

  const row = (copy: boolean) =>
    options.map((o) => {
      const tint = copy ? 'text' : 'textMuted';
      const content = (
        <>
          {o.icon && !compact ? <Icon name={o.icon} size={16} color={tint} /> : null}
          <Text variant="callout" color={tint} numberOfLines={1} style={styles.label}>
            {o.label}
          </Text>
          {o.trailing}
        </>
      );
      const style = [styles.item, scrollable ? null : styles.itemFlex];
      if (copy) {
        return (
          <View key={o.value} style={style}>
            {content}
          </View>
        );
      }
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
          style={style}
          testID={o.testID}>
          {content}
        </Tappable>
      );
    });

  const bar = (
    <View style={[styles.bar, scrollable ? null : styles.full]} accessibilityRole="tablist" onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {row(false)}
      {width && frame ? (
        <Animated.View style={[styles.clip, { width }, clipL]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Animated.View style={[styles.fill, { width }, backL]}>
            <Animated.View style={[styles.clipInner, { width }, clipR]}>
              <Animated.View style={[styles.fill, styles.pill, { width }, backR]}>
                <View style={[styles.copy, { width }]}>{row(true)}</View>
              </Animated.View>
            </Animated.View>
          </Animated.View>
        </Animated.View>
      ) : null}
    </View>
  );

  if (scrollable) {
    return (
      <View style={styles.bleed}>
        <ElasticRow onTouchStart={blockTabSwipe} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scrollPad}>
          {bar}
        </ElasticRow>
      </View>
    );
  }
  return bar;
}

const PAD = 4;

const styles = themedStyles(() => ({
  bar: { flexDirection: 'row', alignItems: 'stretch', minHeight: 44, padding: PAD, borderRadius: radius.pill, backgroundColor: colors.surfaceMuted },
  full: { alignSelf: 'stretch' },
  // Runs edge to edge inside a padded screen so the next tab visibly peeks out.
  bleed: { marginHorizontal: -layout.screenPadding },
  scrollPad: { paddingHorizontal: layout.screenPadding, paddingVertical: spacing.xxs },
  clip: { position: 'absolute', top: PAD, bottom: PAD, left: 0, overflow: 'hidden', borderRadius: radius.pill },
  clipInner: { position: 'absolute', top: 0, bottom: 0, left: 0, overflow: 'hidden', borderRadius: radius.pill },
  fill: { position: 'absolute', top: 0, bottom: 0, left: 0 },
  pill: { backgroundColor: colors.surface, ...shadow.card },
  // The row again, at the bar's own position (the clips start PAD lower than the bar).
  copy: { position: 'absolute', top: -PAD, bottom: -PAD, left: 0, flexDirection: 'row', alignItems: 'stretch', padding: PAD },
  item: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, paddingHorizontal: spacing.md, minHeight: 36, minWidth: 0 },
  itemFlex: { flex: 1, flexBasis: 0, paddingHorizontal: spacing.xs },
  label: { fontWeight: '700', flexShrink: 1 },
}));

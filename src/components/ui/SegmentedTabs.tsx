import { StyleSheet, View } from 'react-native';

import { colors, glass, layout, radius, spacing, themedStyles } from '@/theme';

import { ElasticRow } from './ElasticRow';
import { Text } from './Text';
import { Tappable } from './Tappable';
import { blockTabSwipe } from '@/components/navigation/TabSwipe';

type Props<T extends string> = {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  scrollable?: boolean;
  /** 'pills': rounded chips in a horizontal scroll, so every section is visibly reachable. */
  variant?: 'underline' | 'pills';
};

/** Underlined text tabs (marketplace style): active tab in brand green with a 2 px indicator. */
export function SegmentedTabs<T extends string>({ options, value, onChange, scrollable, variant = 'underline' }: Props<T>) {
  if (variant === 'pills') {
    return (
      <ElasticRow onTouchStart={blockTabSwipe} showsHorizontalScrollIndicator={false} style={styles.pillsBleed} contentContainerStyle={styles.pills}>
        {options.map((o) => {
          const active = o.value === value;
          return (
            <Tappable
              key={o.value}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={o.label}
              onPress={() => onChange(o.value)}
              style={[styles.pill, active ? styles.pillActive : null]}>
              <Text variant="callout" color={active ? 'selectedText' : 'text'} numberOfLines={1}>
                {o.label}
              </Text>
            </Tappable>
          );
        })}
      </ElasticRow>
    );
  }
  const items = options.map((o) => {
    const active = o.value === value;
    return (
      <Tappable
        key={o.value}
        accessibilityRole="tab"
        accessibilityState={{ selected: active }}
        accessibilityLabel={o.label}
        onPress={() => onChange(o.value)}
        style={[styles.item, scrollable ? null : styles.itemFlex, active ? styles.active : null]}>
        <Text variant={active ? 'bodyStrong' : 'callout'} color={active ? 'primary' : 'textMuted'} numberOfLines={1}>
          {o.label}
        </Text>
      </Tappable>
    );
  });
  if (scrollable) {
    return (
      <View style={styles.track}>
        <ElasticRow onTouchStart={blockTabSwipe} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scroll}>
          {items}
        </ElasticRow>
      </View>
    );
  }
  return <View style={[styles.track, styles.row]}>{items}</View>;
}

const styles = themedStyles(() => ({
  track: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  row: { flexDirection: 'row' },
  scroll: { gap: spacing.lg },
  item: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xs,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    marginBottom: -StyleSheet.hairlineWidth,
  },
  itemFlex: { flex: 1 },
  active: { borderBottomColor: colors.action },
  // Runs edge to edge inside a padded screen so the next pill visibly peeks out.
  pillsBleed: { marginHorizontal: -layout.screenPadding },
  pills: { gap: spacing.sm, paddingVertical: spacing.xxs, paddingHorizontal: layout.screenPadding },
  pill: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: glass.fill,
    borderWidth: 1,
    borderColor: colors.border,
    boxShadow: glass.rim,
  },
  pillActive: { backgroundColor: colors.selected, borderColor: colors.selectedBorder },
}));

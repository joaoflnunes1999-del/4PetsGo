import type { ReactNode } from 'react';
import { View } from 'react-native';

import { blockTabSwipe } from '@/components/navigation/TabSwipe';
import { GlassTabs } from '@/components/liquid-glass';
import { useT } from '@/i18n';
import { colors, layout } from '@/theme';

import { ElasticRow } from './ElasticRow';
import { Icon, type IconName } from './Icon';

type Option<T extends string> = { value: T; label: string; icon?: IconName; trailing?: ReactNode; testID?: string };

type Props<T extends string> = {
  options: readonly Option<T>[];
  value: T;
  onChange: (value: T) => void;
  scrollable?: boolean;
  compact?: boolean;
};

/**
 * Web beta (23/12/2026): the bar of tabs drawn by Liquid Glass UI's GlassTabs (the selection travels as a magnifying
 * lens, arrow keys move it). Same props as SegmentedTabs.tsx; the test ids ride on each label.
 */
export function SegmentedTabs<T extends string>({ options, value, onChange, scrollable, compact }: Props<T>) {
  const t = useT();
  const tabs = (
    <GlassTabs<T>
      aria-label={t('Onglets')}
      value={value}
      onValueChange={onChange}
      size="lg"
      className={scrollable ? '' : 'flex w-full [&>[role=radio]]:flex-1 [&>[role=radio]]:min-w-0'}
      options={options.map((o) => ({
        value: o.value,
        'aria-label': t(o.label),
        icon: o.icon && !compact ? <Icon name={o.icon} size={16} color={o.value === value ? 'primary' : 'textMuted'} /> : undefined,
        label: (
          <span data-testid={o.testID} className="inline-flex items-center gap-1.5 truncate" style={{ color: o.value === value ? colors.primary : colors.textMuted }}>
            {t(o.label)}
            {o.trailing}
          </span>
        ),
      }))}
    />
  );
  if (scrollable) {
    return (
      <View style={{ marginHorizontal: -layout.screenPadding }}>
        <ElasticRow onTouchStart={blockTabSwipe} showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: layout.screenPadding, paddingVertical: 2 }}>
          {tabs}
        </ElasticRow>
      </View>
    );
  }
  return <View style={{ alignSelf: 'stretch' }}>{tabs}</View>;
}

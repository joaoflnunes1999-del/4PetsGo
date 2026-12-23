import { View } from 'react-native';

import { GlassBadge } from '@/components/liquid-glass';
import { Icon } from '@/components/ui';
import { colors, radius, themedStyles } from '@/theme';

/** Web beta (23/12/2026): the « Pro » seal, then « Pro » flowing through a drop of gold glass (Liquid Glass UI's GlassBadge). Same props as ProBadge.tsx. */
export function ProBadge({ testID, compact }: { testID?: string; compact?: boolean }) {
  const seal = (
    <View style={styles.compact}>
      <Icon name="mci:check-decagram" size={14} color="accentStrong" />
    </View>
  );
  if (compact) {
    return (
      <View testID={testID} accessibilityLabel="4PetsGo Pro">
        {seal}
      </View>
    );
  }
  return (
    <View testID={testID} accessibilityLabel="4PetsGo Pro" style={styles.row}>
      {seal}
      <GlassBadge className="h-6 w-14 bg-[#EFA43A] text-[12px] font-bold text-[#1A4029]">Pro</GlassBadge>
    </View>
  );
}

const styles = themedStyles(() => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  compact: { width: 24, height: 24, borderRadius: radius.pill, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
}));

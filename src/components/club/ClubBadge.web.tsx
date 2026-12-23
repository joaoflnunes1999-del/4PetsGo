import { View } from 'react-native';

import { GlassBadge } from '@/components/liquid-glass';
import { Icon } from '@/components/ui';
import { colors, radius, themedStyles } from '@/theme';

/** Web beta (23/12/2026): the crown, then « Club » flowing through a drop of gold glass (Liquid Glass UI's GlassBadge). Same props as ClubBadge.tsx. */
export function ClubBadge({ testID, compact }: { testID?: string; compact?: boolean }) {
  const crown = (
    <View style={styles.compact}>
      <Icon name="mci:crown" size={14} color="accentStrong" />
    </View>
  );
  if (compact) {
    return (
      <View testID={testID} accessibilityLabel="Owner Club">
        {crown}
      </View>
    );
  }
  return (
    <View testID={testID} accessibilityLabel="Owner Club" style={styles.row}>
      {crown}
      <GlassBadge className="h-6 w-16 bg-[#EFA43A] text-[12px] font-bold text-[#1A4029]">Club</GlassBadge>
    </View>
  );
}

const styles = themedStyles(() => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  compact: { width: 24, height: 24, borderRadius: radius.pill, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
}));

import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { colors, spacing, themedStyles } from '@/theme';

import { ProBadge } from './ProBadge';

/**
 * What 4PetsGo Pro unlocks on a screen, grouped together under one heading with a single « Pro » seal (founder's
 * request, 03/12/2026: one seal per screen, not one per item).
 */
export function ProSection({ title = 'Inclus dans votre 4PetsGo Plus', subtitle, children, testID }: { title?: string; subtitle?: string; children: ReactNode; testID?: string }) {
  return (
    <View style={styles.section} testID={testID}>
      <View style={styles.head}>
        <ProBadge />
        <Text variant="title" style={styles.flex}>
          {title}
        </Text>
      </View>
      {subtitle ? (
        <Text variant="caption" color="textMuted">
          {subtitle}
        </Text>
      ) : null}
      <View style={styles.body}>{children}</View>
    </View>
  );
}

const styles = themedStyles(() => ({
  section: { gap: spacing.sm, paddingTop: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  body: { gap: spacing.md, marginTop: spacing.xs },
}));

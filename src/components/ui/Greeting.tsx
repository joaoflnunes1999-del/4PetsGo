import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { spacing } from '@/theme';

import { Icon } from './Icon';
import { Text } from './Text';

const HAND: Record<'displayL' | 'displayM', number> = { displayL: 34, displayM: 30 };

/**
 * A greeting title followed by the waving hand of Phosphor (`hand-wave`, duotone, terracotta by day, apricot at night): it replaces the 👋 emoji
 * (founder's choice of 30/12/2026, no emoji left in the interface).
 */
export function Greeting({ children, variant = 'displayL' }: { children: ReactNode; variant?: 'displayL' | 'displayM' }) {
  return (
    <View style={styles.row}>
      <Text variant={variant} accessibilityRole="header" style={styles.text}>
        {children}
      </Text>
      <Icon name="hand-wave" size={HAND[variant]} color="actionText" />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  text: { flexShrink: 1 },
});

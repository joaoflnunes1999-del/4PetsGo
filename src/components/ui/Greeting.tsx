import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { spacing } from '@/theme';

import { Icon } from './Icon';
import { Text } from './Text';

const HAND: Record<'displayL' | 'displayM', number> = { displayL: 34, displayM: 30 };

/**
 * A greeting title followed by the hand of Solar (`hand-heart`, bold duotone, in gold): it replaces the 👋 emoji
 * (founder's choice of 30/12/2026, no emoji left in the interface).
 */
export function Greeting({ children, variant = 'displayL' }: { children: ReactNode; variant?: 'displayL' | 'displayM' }) {
  return (
    <View style={styles.row}>
      <Text variant={variant} accessibilityRole="header" style={styles.text}>
        {children}
      </Text>
      <Icon name="hand-heart" size={HAND[variant]} color="accent" />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  text: { flexShrink: 1 },
});

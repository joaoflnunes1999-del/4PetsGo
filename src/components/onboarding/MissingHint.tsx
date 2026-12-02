import { StyleSheet } from 'react-native';

import { Icon, Tappable, Text, useReveal } from '@/components/ui';
import { spacing } from '@/theme';

/**
 * What still blocks the main button, above it: a link that brings the member to the field (founder's bug report,
 * 02/12/2026: the walk price field was out of sight and the grey button gave no way to find it).
 */
export function MissingHint({ text, target, testID }: { text: string; target?: string; testID?: string }) {
  const reveal = useReveal();
  return (
    <Tappable
      accessibilityRole="link"
      accessibilityHint="Affiche le champ à compléter"
      onPress={() => target && reveal(target)}
      disabled={!target}
      style={styles.row}
      testID={testID}>
      <Text variant="caption" color={target ? 'primary' : 'textMuted'} align="center">
        {text}
      </Text>
      {target ? <Icon name="arrow-right" size={14} color="primary" /> : null}
    </Tappable>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xxs, paddingVertical: spacing.xxs } });

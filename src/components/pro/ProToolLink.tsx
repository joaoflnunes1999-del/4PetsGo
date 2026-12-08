import { router } from 'expo-router';
import { StyleSheet } from 'react-native';

import { Card, Icon, Tappable, Text, type IconName } from '@/components/ui';
import { spacing } from '@/theme';

import { ProBadge } from './ProBadge';

const TOOLS = {
  clients: { icon: 'mci:account-group-outline', label: 'Mes clients', href: '/my-clients' },
  revenues: { icon: 'mci:finance', label: 'Mes revenus', href: '/my-revenues' },
} as const satisfies Record<string, { icon: IconName; label: string; href: string }>;

export type ProTool = keyof typeof TOOLS;

/**
 * One Pet Sitter Pro tool at the top of the screen it belongs to (founder's request, 06/12/2026), on every screen
 * size since the side menu was replaced by the floating island (07/12/2026): « Mes clients » in Demandes,
 * « Mes revenus » in the wallet of the Profile (« Ma vitrine » is itself in the Profile since 08/12/2026).
 */
export function ProToolLink({ tool }: { tool: ProTool }) {
  const t = TOOLS[tool];
  return (
    <Card style={styles.card}>
      <Tappable accessibilityRole="button" accessibilityLabel={t.label} onPress={() => router.push(t.href)} style={styles.row} testID={`pro-tool-${tool}`}>
        <Icon name={t.icon} size={22} color="primary" />
        <Text variant="bodyStrong" style={styles.flex}>
          {t.label}
        </Text>
        <ProBadge compact />
        <Icon name="chevron-right" size={20} color="textSubtle" />
      </Tappable>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { paddingVertical: spacing.xs, gap: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm, minHeight: 44 },
  flex: { flex: 1 },
});

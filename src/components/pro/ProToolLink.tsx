import { router } from 'expo-router';
import { StyleSheet } from 'react-native';

import { Card, Icon, Tappable, Text, type IconName } from '@/components/ui';
import { spacing } from '@/theme';

import { ProBadge } from './ProBadge';

const TOOLS = {
  clients: { icon: 'mci:account-group-outline', label: 'Mes clients', href: '/my-clients' },
  revenues: { icon: 'mci:finance', label: 'Mes revenus', href: '/my-revenues' },
  showcase: { icon: 'mci:storefront-outline', label: 'Ma vitrine', href: '/my-showcase' },
} as const satisfies Record<string, { icon: IconName; label: string; href: string }>;

export type ProTool = keyof typeof TOOLS;

/**
 * One Pet Sitter Pro tool on a phone, at the top of the tab it belongs to (founder's request, 06/12/2026):
 * « Mes clients » in Demandes, « Mes revenus » in Portefeuille, « Ma vitrine » in Profil. On a tablet or computer
 * they are in the side menu's « Pro » group.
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

import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card, Icon, Tappable, Text, type IconName } from '@/components/ui';
import { colors, spacing } from '@/theme';

import { ProBadge } from './ProBadge';

/**
 * The Pet Sitter's Pro tools on a phone (founder's request, 05/12/2026): « Pro » with its seal and a chevron, like the
 * side menu's group, folded by default; it opens on « Mes clients », « Mes revenus » and « Ma vitrine ». Shown in the
 * Profile tab (founder's request, 06/12/2026: no longer at the top of the Statistiques tab).
 */
export function ProToolsGroup() {
  const [open, setOpen] = useState(false);
  return (
    <Card style={styles.card}>
      <Tappable
        accessibilityRole="button"
        accessibilityLabel="Pro"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((o) => !o)}
        style={styles.header}
        testID="profile-pro-group">
        <ProBadge compact />
        <Text variant="bodyStrong" color="textMuted" style={styles.flex}>
          Pro
        </Text>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={20} color="textMuted" />
      </Tappable>
      {open ? (
        <View>
          <View style={styles.divider} />
          <Row icon="mci:account-group-outline" label="Mes clients" onPress={() => router.push('/my-clients')} testID="profile-pro-clients" />
          <View style={styles.divider} />
          <Row icon="mci:finance" label="Mes revenus" onPress={() => router.push('/my-revenues')} testID="profile-pro-revenues" />
          <View style={styles.divider} />
          <Row icon="mci:storefront-outline" label="Ma vitrine" onPress={() => router.push('/my-showcase')} testID="profile-pro-showcase" />
        </View>
      ) : null}
    </Card>
  );
}

function Row({ icon, label, onPress, testID }: { icon: IconName; label: string; onPress: () => void; testID: string }) {
  return (
    <Tappable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.row} testID={testID}>
      <Icon name={icon} size={22} color="primary" />
      <Text variant="bodyStrong" style={styles.flex}>
        {label}
      </Text>
      <Icon name="chevron-right" size={20} color="textSubtle" />
    </Tappable>
  );
}

const styles = StyleSheet.create({
  card: { paddingVertical: spacing.xs, gap: 0 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44, paddingVertical: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm, minHeight: 44 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  flex: { flex: 1 },
});

import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { colors, radius, spacing, themedStyles } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <View style={styles.sectionRow}>
      <Text variant="displayS" style={styles.flex}>
        {children}
      </Text>
      {action}
    </View>
  );
}

export function Divider() {
  return <View style={styles.divider} />;
}

export function InfoRow({
  icon,
  label,
  value,
  labelWidth = 130,
}: {
  icon?: IconName;
  label: string;
  value?: string | null;
  labelWidth?: number;
}) {
  return (
    <View style={styles.infoRow}>
      {icon ? <Icon name={icon} size={18} color="textMuted" /> : null}
      <Text variant="callout" color="textMuted" style={{ width: labelWidth }}>
        {label}
      </Text>
      <Text variant="callout" style={styles.infoValue}>
        {value && value.trim() ? value : '—'}
      </Text>
    </View>
  );
}

export function EmptyState({ icon, title, body, children }: { icon: IconName; title: string; body: string; children?: ReactNode }) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Icon name={icon} size={30} color="primary" />
      </View>
      <Text variant="displayS" align="center">
        {title}
      </Text>
      <Text variant="body" color="textMuted" align="center">
        {body}
      </Text>
      {children ? <View style={styles.emptyActions}>{children}</View> : null}
    </View>
  );
}

type BadgeTone = 'primary' | 'accent' | 'success' | 'warning' | 'danger' | 'info' | 'muted' | 'pro';
const badgeTones = (): Record<BadgeTone, { bg: string; fg: keyof typeof colors }> => ({
  primary: { bg: colors.primarySoft, fg: 'primary' },
  accent: { bg: colors.accentSoft, fg: 'accentStrong' },
  success: { bg: colors.successSoft, fg: 'success' },
  warning: { bg: colors.warningSoft, fg: 'warning' },
  danger: { bg: colors.dangerSoft, fg: 'danger' },
  info: { bg: colors.infoSoft, fg: 'info' },
  muted: { bg: colors.surfaceMuted, fg: 'textMuted' },
  /** 4PetsGo Pro: forest pill, cream text. */
  pro: { bg: colors.action, fg: 'textInverse' },
});

/**
 * Status tag. `textColor` overrides the tone's text/icon colour (e.g. charcoal on a sage tag);
 * Labels are always sentence case ("Identité vérifiée", "En négociation"), bold, in a small pill.
 */
export function Badge({
  label,
  tone = 'primary',
  icon,
  textColor,
}: {
  label: string;
  tone?: BadgeTone;
  icon?: IconName;
  textColor?: keyof typeof colors;
}) {
  const t = badgeTones()[tone];
  const fg = textColor ?? t.fg;
  return (
    <View style={[styles.badge, { backgroundColor: t.bg }]}>
      {icon ? <Icon name={icon} size={12} color={fg} /> : null}
      <Text variant="badge" color={fg}>
        {label}
      </Text>
    </View>
  );
}

const styles = themedStyles(() => ({
  flex: { flex: 1 },
  sectionRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  infoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, paddingVertical: spacing.xs },
  infoValue: { flex: 1 },
  empty: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xxl, paddingHorizontal: spacing.lg },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    backgroundColor: colors.brandTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyActions: { alignSelf: 'stretch', marginTop: spacing.sm, gap: spacing.sm },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs + 2,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
  },
}));

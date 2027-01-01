import { View } from 'react-native';

import { Badge, Text } from '@/components/ui';
import { STATUS_LABELS, type TicketMessage, type TicketStatus } from '@/features/support/support';
import { useT } from '@/i18n';
import { colors, radius, spacing, themedStyles } from '@/theme';

/** « Envoyé » (grey), « Réponse du support » (cocoa), « Traité » (green). */
export function TicketStatusBadge({ status }: { status: TicketStatus }) {
  return <Badge label={STATUS_LABELS[status]} tone={status === 'answered' ? 'primary' : status === 'closed' ? 'success' : 'muted'} />;
}

const when = (iso: string) => {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)} · ${p(d.getHours())}:${p(d.getMinutes())}`;
};

/** One message of a ticket: the member on the right, the support on the left. */
export function TicketBubble({ message, mine }: { message: TicketMessage; mine: boolean }) {
  const t = useT();
  return (
    <View style={[styles.bubble, mine ? styles.mine : styles.theirs]} testID={`support-message-${message.author}`}>
      <Text variant="caption" color={mine ? 'textMuted' : 'primary'} style={styles.who}>
        {mine ? 'Vous' : 'Support 4PetsGo'}
      </Text>
      <Text variant="body" raw>
        {message.body}
      </Text>
      <Text variant="caption" color="textMuted" raw>
        {t(when(message.at))}
      </Text>
    </View>
  );
}

const styles = themedStyles(() => ({
  bubble: { maxWidth: '86%', padding: spacing.md, borderRadius: radius.lg, gap: spacing.xxs },
  mine: { alignSelf: 'flex-end' as const, backgroundColor: colors.primarySoft },
  theirs: { alignSelf: 'flex-start' as const, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  who: { fontWeight: '700' as const },
}));

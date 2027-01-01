import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { ReportSheet } from '@/components/support/ReportSheet';
import { TicketStatusBadge } from '@/components/support/TicketParts';
import { Button, Card, EmptyState, Icon, Screen, SkeletonCard, Tappable, Text } from '@/components/ui';
import { timeAgo } from '@/features/likes/likes';
import { dm, isUnread, kindLabel, type TicketSummary } from '@/features/support/support';
import { useT } from '@/i18n';
import { reloadTickets, useSupportStore } from '@/store/support';
import { colors, spacing, themedStyles } from '@/theme';

/** « Mes signalements » (founder's request of 31/12/2026): each ticket, its number and where it stands. */
export default function MyTicketsScreen() {
  const tickets = useSupportStore((s) => s.tickets);
  const [report, setReport] = useState(false);
  useEffect(() => {
    void reloadTickets();
  }, []);
  return (
    <Screen back title="Mes signalements" onRefresh={reloadTickets}>
      {!tickets ? (
        <SkeletonCard lines={["60%", "40%"]} />
      ) : !tickets.length ? (
        <EmptyState icon="inbox" title="Aucun signalement" body="Un problème avec l’app, un paiement ou une mission ? Écrivez-nous." />
      ) : (
        <View style={styles.list}>
          {tickets.map((t) => (
            <TicketRow key={t.id} ticket={t} />
          ))}
        </View>
      )}
      <Button label="Signaler un problème" icon="flag" variant="secondary" onPress={() => setReport(true)} testID="support-new" />
      <ReportSheet inList visible={report} onClose={() => setReport(false)} />
    </Screen>
  );
}

function TicketRow({ ticket }: { ticket: TicketSummary }) {
  const t = useT();
  const unread = isUnread(ticket);
  const line =
    ticket.status === 'closed'
      ? t('Fermé le {0}').replace('{0}', dm(ticket.closed_at))
      : ticket.status === 'answered' && ticket.last_support_at
        ? `${ticket.mission_start ? `${t('Mission du {0}').replace('{0}', dm(ticket.mission_start))} · ` : ''}${t('réponse {0}').replace('{0}', t(timeAgo(ticket.last_support_at)))}`
        : t('Envoyé le {0}').replace('{0}', dm(ticket.created_at));
  return (
    <Tappable accessibilityRole="button" onPress={() => router.push({ pathname: '/support/[id]', params: { id: ticket.id } })} testID={`support-ticket-${ticket.number}`}>
      <Card style={styles.row}>
        <View style={styles.top}>
          {unread ? <View style={styles.dot} testID={`support-unread-${ticket.number}`} /> : null}
          <Text variant="caption" color="textMuted" style={styles.flex} raw>
            {t('Ticket n° {0}').replace('{0}', String(ticket.number))}
          </Text>
          <TicketStatusBadge status={ticket.status} />
        </View>
        <Text variant="bodyStrong">{kindLabel(ticket.kind)}</Text>
        <View style={styles.top}>
          <Text variant="caption" color="textMuted" style={styles.flex} raw>
            {line}
          </Text>
          <Icon name="chevron-right" size={18} color="textSubtle" />
        </View>
      </Card>
    </Tappable>
  );
}

const styles = themedStyles(() => ({
  flex: { flex: 1 },
  list: { gap: spacing.sm },
  row: { gap: spacing.xxs },
  top: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: spacing.xs },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.danger },
}));

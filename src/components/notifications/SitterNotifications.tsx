import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Icon, IconButton, Sheet, Tappable, Text } from '@/components/ui';
import { cancellationAlerts } from '@/features/notifications/alerts';
import { pendingFor } from '@/features/notifications/pending';
import { formatDay } from '@/lib/dates';
import { useAppStore } from '@/store/useAppStore';
import { radius, spacing } from '@/theme';

/**
 * The Pet Sitter's bell (founder's request of 04/12/2026), at the top of their Profile: new requests and
 * counter-offers waiting for an answer, then missions the Owner cancelled (14 days). A dot while something waits.
 */
export function SitterNotifications() {
  const [open, setOpen] = useState(false);
  const requests = useAppStore((s) => s.requests);
  const myId = useAppStore((s) => s.mySitter?.id);
  const pending = pendingFor(requests, 'sitter', myId);
  const cancelled = cancellationAlerts(requests, 'sitter', []);
  const go = (requestId: string) => {
    setOpen(false);
    router.push({ pathname: '/request/[id]', params: { id: requestId } });
  };
  return (
    <>
      <IconButton
        icon="bell"
        accessibilityLabel={pending.length ? `Notifications, ${pending.length} à traiter` : 'Notifications'}
        onPress={() => setOpen(true)}
        dot={pending.length > 0}
        testID="sitter-notifications"
      />
      <Sheet visible={open} onClose={() => setOpen(false)} title="Notifications">
        {pending.length === 0 && cancelled.length === 0 ? (
          <Text variant="callout" color="textMuted" align="center" testID="sitter-notifications-empty">
            Rien de nouveau pour le moment.
          </Text>
        ) : null}
        {pending.map((p) => (
          <Tappable key={p.key} accessibilityRole="button" onPress={() => go(p.requestId)} style={styles.row} testID={`sitter-notif-${p.requestId}`}>
            <Icon name={p.isNew ? 'inbox' : 'repeat'} size={20} color="primary" />
            <View style={styles.flex}>
              <Text variant="callout">{p.isNew ? 'Nouvelle demande' : 'Contre-proposition'}</Text>
              <Text variant="caption" color="textMuted">
                {p.fromName ? `@${p.fromName} · ` : ''}
                {formatDay(p.startDate)}
              </Text>
            </View>
            <Icon name="chevron-right" size={18} color="textSubtle" />
          </Tappable>
        ))}
        {cancelled.map((c) => (
          <Tappable key={c.key} accessibilityRole="button" onPress={() => go(c.requestId)} style={styles.row}>
            <Icon name="x-circle" size={20} color="danger" />
            <View style={styles.flex}>
              <Text variant="callout">{c.kind === 'closed' ? 'Compte supprimé · mission annulée' : 'Mission annulée par le propriétaire'}</Text>
              <Text variant="caption" color="textMuted">
                {formatDay(c.startDate)}
              </Text>
            </View>
            <Icon name="chevron-right" size={18} color="textSubtle" />
          </Tappable>
        ))}
        <Button label="Fermer" variant="ghost" onPress={() => setOpen(false)} testID="sitter-notifications-close" />
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md },
  flex: { flex: 1 },
});

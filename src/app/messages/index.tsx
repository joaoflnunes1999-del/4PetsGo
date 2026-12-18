import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { SitterAvatar } from '@/components/sitters/SitterAvatar';
import { Button, Card, EmptyState, Icon, Screen, Tappable, Text } from '@/components/ui';
import { dayLabel, formatTime } from '@/features/chat/format';
import { buildInbox, type InboxEntry } from '@/features/messages/inbox';
import type { SitterProfile } from '@/domain/types';
import { findSitter, useAppStore } from '@/store/useAppStore';
import { colors, spacing, themedStyles } from '@/theme';
import { refreshAll } from '@/store/accountSync';

/**
 * Every conversation, most recent first (like WhatsApp). Only mission chats: members write to each other once a
 * mission is confirmed, never before (founder's decision, 02/12/2026). The Pet Sitter opens it from their Accueil too
 * (08/12/2026).
 */
export default function MessagesScreen() {
  const chats = useAppStore((s) => s.chats);
  const requests = useAppStore((s) => s.requests);
  const mySitter = useAppStore((s) => s.mySitter);
  const isSitter = useAppStore((s) => s.role === 'sitter');

  const inbox = buildInbox([
    ...Object.entries(chats).map(([key, c]) => ({ key, kind: 'mission' as const, messages: c.messages })),
  ]);
  // The other member of each mission: the Pet Sitter for an Owner, the Owner for a Pet Sitter (08/12/2026).
  const rows = inbox.flatMap((e): (InboxEntry & { sitter?: SitterProfile; name: string })[] => {
    const request = requests.find((r) => r.id === e.key);
    if (isSitter) return request ? [{ ...e, name: request.ownerName ? `@${request.ownerName}` : 'Propriétaire' }] : [];
    const sitter = request?.lockedSitterId ? findSitter(request.lockedSitterId, mySitter) : undefined;
    return sitter ? [{ ...e, sitter, name: sitter.firstName }] : [];
  });
  const today = dayLabel(new Date().toISOString());

  return (
    <Screen back title="Messages" onRefresh={refreshAll}>
      {rows.length === 0 ? (
        isSitter ? (
          <EmptyState icon="message-circle" title="Aucune conversation" body="La messagerie s’ouvre avec un propriétaire dès qu’une mission est confirmée. Vous retrouverez ici le chat de vos missions.">
            <Button label="Mes demandes" onPress={() => router.push('/missions')} testID="messages-requests" />
          </EmptyState>
        ) : (
          <EmptyState icon="message-circle" title="Aucune conversation" body="La messagerie s’ouvre avec un Pet Sitter dès qu’une mission est confirmée. Vous retrouverez ici le chat de vos missions.">
            <Button label="Trouver un Pet Sitter" onPress={() => router.push('/search')} testID="messages-search" />
          </EmptyState>
        )
      ) : (
        <Card padded={false} style={styles.list} testID="messages-list">
          {rows.map((r, i) => (
            <Tappable
              key={`${r.kind}-${r.key}`}
              accessibilityRole="button"
              accessibilityLabel={`Conversation avec ${r.name}`}
              onPress={() => router.push({ pathname: '/mission/[id]', params: { id: r.key } })}
              style={[styles.row, i > 0 ? styles.divider : null]}
              testID={`messages-${r.kind}-${r.key}`}>
              {r.sitter ? (
                <SitterAvatar sitter={r.sitter} size={52} />
              ) : (
                <View style={styles.initial}>
                  <Icon name="user" size={24} color="textSubtle" />
                </View>
              )}
              <View style={styles.flex}>
                <View style={styles.top}>
                  <Text variant="bodyStrong" style={styles.flex} numberOfLines={1}>
                    {r.name}
                    <Text variant="caption" color="textMuted">{`  ·  Mission ${r.key}`}</Text>
                  </Text>
                  {r.at ? (
                    <Text variant="caption" color="textMuted">
                      {dayLabel(r.at) === today ? formatTime(r.at) : dayLabel(r.at)}
                    </Text>
                  ) : null}
                </View>
                <Text variant="callout" color="textMuted" numberOfLines={1}>
                  {r.preview}
                </Text>
              </View>
            </Tappable>
          ))}
        </Card>
      )}
    </Screen>
  );
}

const styles = themedStyles(() => ({
  list: { overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  flex: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  initial: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
}));

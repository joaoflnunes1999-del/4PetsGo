import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { SitterAvatar } from '@/components/sitters/SitterAvatar';
import { Button, Card, EmptyState, Screen, Tappable, Text } from '@/components/ui';
import { dayLabel, formatTime } from '@/features/chat/format';
import { buildInbox } from '@/features/messages/inbox';
import { findSitter, useAppStore } from '@/store/useAppStore';
import { colors, spacing } from '@/theme';

/** Every conversation: mission chats and direct messages, most recent first (like WhatsApp). */
export default function MessagesScreen() {
  const chats = useAppStore((s) => s.chats);
  const directChats = useAppStore((s) => s.directChats);
  const requests = useAppStore((s) => s.requests);
  const mySitter = useAppStore((s) => s.mySitter);

  const inbox = buildInbox([
    ...Object.entries(chats).map(([key, c]) => ({ key, kind: 'mission' as const, messages: c.messages })),
    ...Object.values(directChats).map((c) => ({ key: c.peerId, kind: 'direct' as const, messages: c.messages })),
  ]);
  const rows = inbox.flatMap((e) => {
    const sitterId = e.kind === 'mission' ? requests.find((r) => r.id === e.key)?.lockedSitterId : e.key;
    const sitter = sitterId ? findSitter(sitterId, mySitter) : undefined;
    return sitter ? [{ ...e, sitter }] : [];
  });
  const today = dayLabel(new Date().toISOString());

  return (
    <Screen back title="Messages">
      {rows.length === 0 ? (
        <EmptyState icon="message-circle" title="Aucune conversation" body="Écrivez à un Pet Sitter depuis son profil, ou retrouvez ici le chat de vos missions.">
          <Button label="Trouver un Pet Sitter" onPress={() => router.push('/search')} testID="messages-search" />
        </EmptyState>
      ) : (
        <Card padded={false} style={styles.list} testID="messages-list">
          {rows.map((r, i) => (
            <Tappable
              key={`${r.kind}-${r.key}`}
              accessibilityRole="button"
              accessibilityLabel={`Conversation avec ${r.sitter.firstName}`}
              onPress={() =>
                r.kind === 'mission'
                  ? router.push({ pathname: '/mission/[id]', params: { id: r.key } })
                  : router.push({ pathname: '/messages/[id]', params: { id: r.key } })
              }
              style={[styles.row, i > 0 ? styles.divider : null]}
              testID={`messages-${r.kind}-${r.key}`}>
              <SitterAvatar sitter={r.sitter} size={52} />
              <View style={styles.flex}>
                <View style={styles.top}>
                  <Text variant="bodyStrong" style={styles.flex} numberOfLines={1}>
                    {r.sitter.firstName}
                    {r.kind === 'mission' ? <Text variant="caption" color="textMuted">{`  ·  Mission ${r.key}`}</Text> : null}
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

const styles = StyleSheet.create({
  list: { overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  flex: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});

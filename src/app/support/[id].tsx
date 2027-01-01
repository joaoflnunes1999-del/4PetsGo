import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';

import { TicketBubble, TicketStatusBadge } from '@/components/support/TicketParts';
import { Button, Input, Screen, SkeletonLines, Text } from '@/components/ui';
import { dm, kindLabel, TICKET_MAX, type TicketThread } from '@/features/support/support';
import { useT } from '@/i18n';
import { fetchMyTicket, replyTicket } from '@/lib/support';
import { reloadTickets, useSupportStore } from '@/store/support';
import { spacing, themedStyles } from '@/theme';

/**
 * One ticket (founder's request of 31/12/2026): the conversation with the support; the member can answer until the
 * support marks it « Traité ». Opening it marks the replies as read; a new reply arrives live.
 */
export default function TicketScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useT();
  const [thread, setThread] = useState<TicketThread>();
  const [error, setError] = useState<string>();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [sendError, setSendError] = useState<string>();
  // Every change of the member's tickets (Realtime) reads the conversation again.
  const version = useSupportStore((s) => s.tickets?.find((x) => x.id === id)?.updated_at ?? '');

  const load = useCallback(async () => {
    try {
      setThread(await fetchMyTicket(id));
      setError(undefined);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [id]);
  useEffect(() => {
    let alive = true;
    fetchMyTicket(id).then(
      (t) => {
        if (!alive) return;
        setThread(t);
        setError(undefined);
        void reloadTickets();
      },
      (e: unknown) => alive && setError(e instanceof Error ? e.message : String(e)),
    );
    return () => {
      alive = false;
    };
  }, [id, version]);

  const send = async () => {
    if (!text.trim() || busy) return;
    setBusy(true);
    setSendError(undefined);
    const err = await replyTicket(id, text);
    setBusy(false);
    if (err) return setSendError(err);
    setText('');
    await load();
    void reloadTickets();
  };

  const footer =
    thread && thread.status !== 'closed' ? (
      <View style={styles.composer}>
        <Input multiline value={text} onChangeText={setText} placeholder="Répondre au support…" maxLength={TICKET_MAX} testID="support-reply" />
        {sendError ? (
          <Text variant="caption" color="danger" testID="support-reply-error">
            {sendError}
          </Text>
        ) : null}
        <Button label="Envoyer" icon="send" disabled={!text.trim()} loading={busy} onPress={send} testID="support-reply-send" />
      </View>
    ) : undefined;

  return (
    <Screen back title="Mes signalements" headerRight={thread ? <TicketStatusBadge status={thread.status} /> : undefined} footer={footer}>
      {error ? <Text color="danger">{error}</Text> : null}
      {!thread && !error ? <SkeletonLines lines={5} /> : null}
      {thread ? (
        <>
          <View style={styles.head}>
            <Text variant="caption" color="textMuted" raw>
              {t('Ticket n° {0}').replace('{0}', String(thread.number))}
            </Text>
            <Text variant="title">{kindLabel(thread.kind)}</Text>
            {thread.mission_start ? (
              <Text variant="callout" color="textMuted" raw>
                {t(thread.other_handle ? 'Mission du {0} avec @{1}' : 'Mission du {0}').replace('{0}', dm(thread.mission_start)).replace('{1}', thread.other_handle ?? '')}
              </Text>
            ) : null}
          </View>
          <View style={styles.thread} testID="support-thread">
            {thread.messages.map((m) => (
              <TicketBubble key={m.id} message={m} mine={m.author === 'member'} />
            ))}
          </View>
          {thread.status === 'closed' ? (
            <Text variant="callout" color="textMuted" style={styles.center} testID="support-closed">
              Ce signalement est traité. Pour un nouveau problème, envoyez un autre signalement.
            </Text>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

const styles = themedStyles(() => ({
  head: { gap: spacing.xxs },
  thread: { gap: spacing.sm },
  composer: { gap: spacing.xs },
  center: { textAlign: 'center' as const },
}));

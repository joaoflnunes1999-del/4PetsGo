import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Icon, IconButton, Sheet, Tappable, Text } from '@/components/ui';
import { cancellationAlerts } from '@/features/notifications/alerts';
import { pendingFor } from '@/features/notifications/pending';
import { careToRead } from '@/features/care/careSheet';
import { likeKey, timeAgo, unseenLikes } from '@/features/likes/likes';
import { formatDay } from '@/lib/dates';
import { useAppStore } from '@/store/useAppStore';
import { radius, spacing } from '@/theme';

/**
 * The Pet Sitter's bell (founder's request of 04/12/2026), at the top of their Profile: new requests and
 * counter-offers waiting for an answer, then missions the Owner cancelled (14 days), then the likes on the Pet Sitter
 * Pro's photos and stories (founder's request, 08/12/2026, as on the Owner's home). A dot while something waits.
 */
export function SitterNotifications() {
  const [open, setOpen] = useState(false);
  const requests = useAppStore((s) => s.requests);
  const myId = useAppStore((s) => s.mySitter?.id);
  const pending = pendingFor(requests, 'sitter', myId);
  const cancelled = cancellationAlerts(requests, 'sitter', []);
  const likes = useAppStore((s) => s.likeActivity) ?? [];
  const likesSeenAt = useAppStore((s) => s.likesSeenAt);
  const newLikes = unseenLikes(likes, likesSeenAt).length;
  // Care sheets to read (09/12/2026): only when there is something to see; a dot until read.
  const chats = useAppStore((s) => s.chats);
  const careIds = careToRead(chats);
  const close = () => {
    setOpen(false);
    if (likes.length) useAppStore.getState().markLikesSeen();
  };
  const go = (requestId: string) => {
    setOpen(false);
    router.push({ pathname: '/request/[id]', params: { id: requestId } });
  };
  return (
    <>
      <IconButton
        icon="bell"
        accessibilityLabel={pending.length + newLikes + careIds.length ? `Notifications, ${pending.length + newLikes + careIds.length} à traiter` : 'Notifications'}
        onPress={() => setOpen(true)}
        dot={pending.length + newLikes + careIds.length > 0}
        testID="sitter-notifications"
      />
      <Sheet visible={open} onClose={close} title="Notifications">
        {pending.length === 0 && cancelled.length === 0 && likes.length === 0 && careIds.length === 0 ? (
          <Text variant="callout" color="textMuted" align="center" testID="sitter-notifications-empty">
            Rien de nouveau pour le moment.
          </Text>
        ) : null}
        {careIds.map((id) => (
          <Tappable
            key={`care:${id}`}
            accessibilityRole="button"
            onPress={() => {
              setOpen(false);
              router.push({ pathname: '/mission/[id]', params: { id } });
            }}
            style={styles.row}
            testID={`sitter-care-${id}`}>
            <Icon name="mci:medical-bag" size={20} color="warning" />
            <View style={styles.flex}>
              <Text variant="callout">Fiche de soins à lire</Text>
              <Text variant="caption" color="textMuted">
                {formatDay(requests.find((r) => r.id === id)?.startDate ?? '')}
              </Text>
            </View>
            <Icon name="chevron-right" size={18} color="textSubtle" />
          </Tappable>
        ))}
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
        {likes.slice(0, 20).map((l) => (
          <Tappable
            key={likeKey(l)}
            accessibilityRole="button"
            onPress={() => {
              close();
              router.push('/profile');
            }}
            style={styles.row}
            testID={`sitter-like-${likeKey(l)}`}>
            <Icon name="mci:heart" size={20} color={likesSeenAt && l.createdAt <= likesSeenAt ? 'textSubtle' : 'danger'} />
            <View style={styles.flex}>
              <Text variant="callout">{l.story ? `${l.handle ? `@${l.handle}` : l.firstName} a aimé votre story` : `${l.handle ? `@${l.handle}` : l.firstName} a aimé votre photo`}</Text>
              <Text variant="caption" color="textMuted">
                {timeAgo(l.createdAt)}
              </Text>
            </View>
            <Icon name="chevron-right" size={18} color="textSubtle" />
          </Tappable>
        ))}
        <Button label="Fermer" variant="ghost" onPress={close} testID="sitter-notifications-close" />
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md },
  flex: { flex: 1 },
});

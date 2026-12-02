import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Icon, Tappable, Text } from '@/components/ui';
import { cancellationAlerts } from '@/features/notifications/alerts';
import { likeKey, unseenLikes, type LikeActivity } from '@/features/likes/likes';
import { tr, useLanguage } from '@/i18n';
import { formatDay } from '@/lib/dates';
import { localIdOf } from '@/store/likes';
import { findSitter, useAppStore } from '@/store/useAppStore';
import { colors, layout, radius, shadow, spacing } from '@/theme';

const canNotify = () =>
  Platform.OS === 'web' && typeof window !== 'undefined' && 'Notification' in window && window.Notification.permission === 'granted';

function browserNotify(title: string, body: string, tag: string, priority: boolean, onClick: () => void) {
  if (!canNotify()) return;
  try {
    // A priority alert stays on screen until the member acts on it.
    const n = new window.Notification(`4PetsGo · ${title}`, { body, tag, icon: '/favicon.ico', requireInteraction: priority });
    n.onclick = () => {
      window.focus();
      onClick();
    };
  } catch {
    // some browsers only allow notifications from a service worker: the in-app alert is enough
  }
}

/**
 * Alerts above every screen (founder's request, 02/12/2026):
 *  * PRIORITY: a mission cancelled by the other party. A red card that stays until "J'ai compris", plus a browser
 *    notification that stays too. Shown even when it happened while the app was closed (read once per device).
 *  * A like on one of my pets' photos: "@Ines41 a aimé une photo de Pistache · il y a 2 min" for a few seconds.
 */
export function AlertsCenter() {
  const requests = useAppStore((s) => s.requests);
  const role = useAppStore((s) => s.role);
  const dismissed = useAppStore((s) => s.dismissedAlerts);
  const mySitter = useAppStore((s) => s.mySitter);
  const likes = useAppStore((s) => s.likeActivity);
  const likesSeenAt = useAppStore((s) => s.likesSeenAt);
  const lang = useLanguage();
  const insets = useSafeAreaInsets();

  const alerts = cancellationAlerts(requests, role, dismissed ?? []);
  const alert = alerts[0];
  const who =
    alert?.by === 'owner' ? (alert.ownerName ? `@${alert.ownerName}` : tr('Le propriétaire', lang)) : alert?.sitterId ? findSitter(alert.sitterId, mySitter)?.firstName ?? 'Le Pet Sitter' : 'Le Pet Sitter';

  // Browser notification once per alert (the in-app card stays until read).
  const notified = useRef(new Set<string>());
  useEffect(() => {
    if (!alert || notified.current.has(alert.key)) return;
    notified.current.add(alert.key);
    browserNotify(tr('Mission annulée', lang), tr(`${who} a annulé la mission du ${formatDay(alert.startDate)}`, lang), alert.key, true, () =>
      router.push({ pathname: '/request/[id]', params: { id: alert.requestId } }),
    );
  }, [alert, who, lang]);

  // Likes: a short banner for each new one (not the ones already there when the app opened).
  const known = useRef<Set<string> | undefined>(undefined);
  const [likeBanner, setLikeBanner] = useState<LikeActivity>();
  useEffect(() => {
    const list = unseenLikes(likes ?? [], likesSeenAt);
    if (!known.current) {
      known.current = new Set((likes ?? []).map(likeKey));
      return;
    }
    const fresh = list.find((l) => !known.current!.has(likeKey(l)));
    for (const l of likes ?? []) known.current.add(likeKey(l));
    if (!fresh) return;
    const name = fresh.handle ? `@${fresh.handle}` : fresh.firstName;
    browserNotify(tr('Nouveau j’aime', lang), tr(`${name} a aimé une photo de ${fresh.petName}`, lang), `like:${likeKey(fresh)}`, false, () =>
      router.push({ pathname: '/pet/[id]', params: { id: localIdOf(fresh.petId) } }),
    );
    const show = setTimeout(() => setLikeBanner(fresh), 0);
    const hide = setTimeout(() => setLikeBanner(undefined), 6000);
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, [likes, likesSeenAt, lang]);

  if (alert) {
    return (
      <View style={[styles.wrap, { top: insets.top + spacing.sm }]} pointerEvents="box-none">
        <View style={[styles.card, styles.priority]} accessibilityRole="alert" testID="priority-alert">
          <View style={styles.row}>
            <View style={[styles.icon, styles.iconDanger]}>
              <Icon name="alert-triangle" size={18} color="textInverse" />
            </View>
            <View style={styles.flex}>
              <Text variant="bodyStrong" color="danger">
                Mission annulée
              </Text>
              <Text variant="callout">{`${who} a annulé la mission du ${formatDay(alert.startDate)}`}</Text>
              {alert.by === 'sitter' ? (
                <Text variant="caption" color="textMuted">
                  Vous êtes remboursé intégralement, frais de service compris.
                </Text>
              ) : null}
            </View>
          </View>
          <View style={styles.actions}>
            <Button
              label="Voir la demande"
              size="sm"
              variant="secondary"
              onPress={() => {
                useAppStore.getState().dismissAlert(alert.key);
                router.push({ pathname: '/request/[id]', params: { id: alert.requestId } });
              }}
              testID="priority-alert-open"
            />
            <Button label="J’ai compris" size="sm" onPress={() => useAppStore.getState().dismissAlert(alert.key)} testID="priority-alert-ok" />
          </View>
        </View>
      </View>
    );
  }

  if (!likeBanner) return null;
  return (
    <View style={[styles.wrap, { top: insets.top + spacing.sm }]} pointerEvents="box-none">
      <Tappable
        accessibilityRole="button"
        onPress={() => {
          setLikeBanner(undefined);
          router.push({ pathname: '/pet/[id]', params: { id: localIdOf(likeBanner.petId) } });
        }}
        style={[styles.card, styles.row]}
        testID="like-notification">
        <View style={[styles.icon, styles.iconLike]}>
          <Icon name="mci:heart" size={18} color="textInverse" />
        </View>
        <View style={styles.flex}>
          <Text variant="bodyStrong">Nouveau j’aime</Text>
          <Text variant="caption" color="textMuted" numberOfLines={1}>
            {`${likeBanner.handle ? `@${likeBanner.handle}` : likeBanner.firstName} a aimé une photo de ${likeBanner.petName}`}
          </Text>
        </View>
      </Tappable>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  wrap: { position: 'absolute', left: layout.screenPadding, right: layout.screenPadding, alignItems: 'center', zIndex: 60 },
  card: {
    width: '100%',
    maxWidth: 480,
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    ...shadow.floating,
  },
  priority: { borderWidth: 2, borderColor: colors.danger },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm },
  icon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  iconDanger: { backgroundColor: colors.danger },
  iconLike: { backgroundColor: colors.accent },
});

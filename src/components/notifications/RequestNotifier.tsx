import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, PopIn, Tappable, Text } from '@/components/ui';
import { newSince, pendingFor, type PendingItem } from '@/features/notifications/pending';
import { tr, useLanguage } from '@/i18n';
import { formatDay } from '@/lib/dates';
import { useAppStore } from '@/store/useAppStore';
import { colors, layout, radius, shadow, spacing, themedStyles } from '@/theme';

/** What waits for this member's answer (badge of the Demandes / Missions tab). */
export function usePending(): PendingItem[] {
  const requests = useAppStore((s) => s.requests);
  const role = useAppStore((s) => s.role);
  const myId = useAppStore((s) => (s.role === 'sitter' ? s.mySitter?.id : s.owner?.id));
  return pendingFor(requests, role, myId);
}

const canNotify = () => Platform.OS === 'web' && typeof window !== 'undefined' && 'Notification' in window;

/** Web app: asks once for the browser's notifications (from the "Activer les notifications" card). */
export async function enableBrowserNotifications(): Promise<boolean> {
  if (!canNotify()) return false;
  return (await window.Notification.requestPermission()) === 'granted';
}
export const browserNotificationsState = (): 'granted' | 'denied' | 'default' | 'unsupported' =>
  canNotify() ? (window.Notification.permission as 'granted' | 'denied' | 'default') : 'unsupported';

/**
 * Notifies the member of what just arrived (founder's request, 01/12/2026: the Pet Sitter must know when a request
 * arrives): a banner at the top of the app that opens the request, and, on the web app with the permission given,
 * a browser notification. Requests arrive live (Realtime), every minute and when the app comes back.
 */
export function RequestNotifier() {
  const pending = usePending();
  const role = useAppStore((s) => s.role);
  const lang = useLanguage();
  const insets = useSafeAreaInsets();
  const seen = useRef<PendingItem[] | undefined>(undefined);
  const [banner, setBanner] = useState<PendingItem>();

  useEffect(() => {
    // The first list is what was already there when the app opened: nothing to announce.
    if (!seen.current) {
      seen.current = pending;
      return;
    }
    const fresh = newSince(seen.current, pending);
    seen.current = pending;
    if (!fresh.length) return;
    const item = fresh[0];
    const title = tr(role === 'sitter' ? (item.isNew ? 'Nouvelle demande' : 'Nouvelle contre-proposition') : 'Le Pet Sitter a répondu', lang);
    const body = item.fromName ? `@${item.fromName} · ${tr(formatDay(item.startDate), lang)}` : tr(formatDay(item.startDate), lang);
    const show = setTimeout(() => setBanner(item), 0);
    const hide = setTimeout(() => setBanner(undefined), 7000);
    if (canNotify() && window.Notification.permission === 'granted') {
      try {
        const n = new window.Notification(`4PetsGo · ${title}`, { body, tag: item.key, icon: '/favicon.ico' });
        n.onclick = () => {
          window.focus();
          router.push({ pathname: '/request/[id]', params: { id: item.requestId } });
        };
      } catch {
        // some browsers only allow notifications from a service worker: the banner is enough
      }
    }
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, [pending, role, lang]);

  if (!banner) return null;
  return (
    <PopIn style={[styles.wrap, { top: insets.top + spacing.sm }]} pointerEvents="box-none">
      <Tappable
        accessibilityRole="button"
        onPress={() => {
          setBanner(undefined);
          router.push({ pathname: '/request/[id]', params: { id: banner.requestId } });
        }}
        style={styles.banner}
        testID="request-notification">
        <View style={styles.icon}>
          <Icon name="bell" size={18} color="textInverse" />
        </View>
        <View style={styles.flex}>
          <Text variant="bodyStrong">{role === 'sitter' ? (banner.isNew ? 'Nouvelle demande' : 'Nouvelle contre-proposition') : 'Le Pet Sitter a répondu'}</Text>
          <Text variant="caption" color="textMuted" numberOfLines={1}>
            {banner.fromName ? `@${banner.fromName} · ${formatDay(banner.startDate)}` : formatDay(banner.startDate)}
          </Text>
        </View>
        <Icon name="chevron-right" size={18} color="textSubtle" />
      </Tappable>
    </PopIn>
  );
}

const styles = themedStyles(() => ({
  flex: { flex: 1 },
  wrap: { position: 'absolute', left: layout.screenPadding, right: layout.screenPadding, alignItems: 'center', zIndex: 50 },
  banner: {
    width: '100%',
    maxWidth: 480,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    ...shadow.floating,
  },
  icon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.action },
}));

import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Icon, PopIn, Tappable, Text, ConcentricView } from '@/components/ui';
import { cancellationAlerts } from '@/features/notifications/alerts';
import { careToRead } from '@/features/care/careSheet';
import { likeKey, unseenLikes, type LikeActivity } from '@/features/likes/likes';
import { isUnread } from '@/features/support/support';
import { tr, useLanguage } from '@/i18n';
import { formatDay } from '@/lib/dates';
import { localIdOf } from '@/store/likes';
import { useSupportLive, useSupportStore } from '@/store/support';
import { findSitter, useAppStore } from '@/store/useAppStore';
import { colors, layout, radius, shadow, spacing, themedStyles } from '@/theme';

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
  const chats = useAppStore((s) => s.chats);
  const pets = useAppStore((s) => s.pets);
  const clubAlerts = useAppStore((s) => s.clubWatch?.alerts);
  const lang = useLanguage();
  const insets = useSafeAreaInsets();
  useSupportLive();
  const tickets = useSupportStore((s) => s.tickets);

  const alerts = cancellationAlerts(requests, role, dismissed ?? []);
  const alert = alerts[0];
  // A closed account has an anonymous name now: "Le propriétaire" / "Le Pet Sitter".
  const who =
    alert?.kind === 'closed'
      ? alert.by === 'owner'
        ? 'Le propriétaire'
        : 'Le Pet Sitter'
      : alert?.by === 'owner'
        ? alert.ownerName
          ? `@${alert.ownerName}`
          : 'Le propriétaire'
        : alert?.sitterId
          ? (findSitter(alert.sitterId, mySitter)?.firstName ?? 'Le Pet Sitter')
          : 'Le Pet Sitter';
  const texts = alert ? alertTexts(alert.kind, alert.by, !!alert.ended, who, formatDay(alert.startDate)) : undefined;

  // Browser notification once per alert (the in-app card stays until read).
  const notified = useRef(new Set<string>());
  useEffect(() => {
    if (!alert || notified.current.has(alert.key)) return;
    notified.current.add(alert.key);
    const t = alertTexts(alert.kind, alert.by, !!alert.ended, tr(who, lang), formatDay(alert.startDate));
    browserNotify(tr(t.title, lang), tr(t.body, lang), alert.key, true, () =>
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

  // Owner Club alerts (founder's request, 09/12/2026): a notification for each new one (not those already there at
  // opening); the red bubble of « Mes alertes » counts them until the screen is opened.
  const clubKnown = useRef<Set<string> | null>(null);
  useEffect(() => {
    const all = clubAlerts ?? [];
    if (!clubKnown.current) {
      clubKnown.current = new Set(all.map((a) => a.id));
      return;
    }
    for (const a of all) {
      if (clubKnown.current.has(a.id)) continue;
      clubKnown.current.add(a.id);
      const body = a.kind === 'freed' ? `@${a.sitterName} est de nouveau disponible` : `Nouveau Pet Sitter Plus près de chez vous : @${a.sitterName}`;
      browserNotify('Owner Club', tr(body, lang), `club:${a.id}`, false, () => router.push('/my-alerts'));
    }
  }, [clubAlerts, lang]);

  // Walk Update (05/12/2026): the Owner hears of each new one, during the walk (not those already there at opening).
  const walkKnown = useRef<Set<string> | null>(null);
  const [walkBanner, setWalkBanner] = useState<{ requestId: string; index: number; petName: string }>();
  useEffect(() => {
    if (role === 'sitter') return;
    const all = Object.entries(chats ?? {}).flatMap(([requestId, c]) => (c.walkUpdates ?? []).map((w) => ({ requestId, index: w.index })));
    if (!walkKnown.current) {
      walkKnown.current = new Set(all.map((w) => `${w.requestId}:${w.index}`));
      return;
    }
    const fresh = all.find((w) => !walkKnown.current!.has(`${w.requestId}:${w.index}`));
    for (const w of all) walkKnown.current.add(`${w.requestId}:${w.index}`);
    if (!fresh) return;
    const req = requests.find((r) => r.id === fresh.requestId);
    const petName =
      pets.filter((p) => req?.petIds.includes(p.id)).map((p) => p.name).join(' & ') || (req?.petSummaries ?? []).map((p) => p.name).join(' & ') || '';
    browserNotify('Walk Update', tr(walkBody(petName), lang), `walk:${fresh.requestId}:${fresh.index}`, false, () =>
      router.push({ pathname: '/mission/[id]', params: { id: fresh.requestId } }),
    );
    const show = setTimeout(() => setWalkBanner({ ...fresh, petName }), 0);
    const hide = setTimeout(() => setWalkBanner(undefined), 8000);
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, [chats, role, requests, pets, lang]);

  // Care sheet (09/12/2026): the Pet Sitter hears of each mission whose sheet holds something to see, once.
  const careKnown = useRef<Set<string> | null>(null);
  const [careBanner, setCareBanner] = useState<{ requestId: string; petName: string }>();
  useEffect(() => {
    if (role !== 'sitter') return;
    const ids = careToRead(chats ?? {});
    if (!careKnown.current) careKnown.current = new Set();
    const fresh = ids.find((id) => !careKnown.current!.has(id) && !(dismissed ?? []).includes(`care:${id}`));
    for (const id of ids) careKnown.current.add(id);
    if (!fresh) return;
    useAppStore.getState().dismissAlert(`care:${fresh}`);
    const req = requests.find((r) => r.id === fresh);
    const petName = (req?.petSummaries ?? []).map((p) => p.name).join(' & ') || pets.filter((p) => req?.petIds.includes(p.id)).map((p) => p.name).join(' & ');
    browserNotify(tr('Fiche de soins à lire', lang), tr(careBody(petName), lang), `care:${fresh}`, false, () =>
      router.push({ pathname: '/mission/[id]', params: { id: fresh } }),
    );
    const show = setTimeout(() => setCareBanner({ requestId: fresh, petName }), 0);
    const hide = setTimeout(() => setCareBanner(undefined), 10000);
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, [chats, role, requests, pets, dismissed, lang]);

  // Support (31/12/2026): a banner and a browser notification for each new reply (not those already there at opening).
  const supportKnown = useRef<Set<string> | null>(null);
  const [supportBanner, setSupportBanner] = useState<{ id: string; number: number }>();
  useEffect(() => {
    if (!tickets) return;
    const unread = tickets.filter(isUnread).map((t) => ({ id: t.id, number: t.number, key: `${t.id}:${t.last_support_at}` }));
    if (!supportKnown.current) {
      supportKnown.current = new Set(unread.map((u) => u.key));
      return;
    }
    const fresh = unread.find((u) => !supportKnown.current!.has(u.key));
    for (const u of unread) supportKnown.current.add(u.key);
    if (!fresh) return;
    const body = tr('Ticket n° {0} · touchez pour lire la réponse', lang).replace('{0}', String(fresh.number));
    browserNotify(tr('Réponse du support', lang), body, `support:${fresh.key}`, false, () =>
      router.push({ pathname: '/support/[id]', params: { id: fresh.id } }),
    );
    const show = setTimeout(() => setSupportBanner(fresh), 0);
    const hide = setTimeout(() => setSupportBanner(undefined), 10000);
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, [tickets, lang]);

  if (alert) {
    return (
      <PopIn style={[styles.wrap, { top: insets.top + spacing.sm }]} pointerEvents="box-none">
        <ConcentricView style={[styles.card, styles.priority]} accessibilityRole="alert" testID="priority-alert">
          <View style={styles.row}>
            <View style={[styles.icon, styles.iconDanger]}>
              <Icon name="alert-triangle" size={18} color="textInverse" />
            </View>
            <View style={styles.flex}>
              <Text variant="bodyStrong" color="danger">
                {texts!.title}
              </Text>
              <Text variant="callout">{texts!.body}</Text>
              {texts!.detail ? (
                <Text variant="caption" color="textMuted">
                  {texts!.detail}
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
        </ConcentricView>
      </PopIn>
    );
  }

  if (supportBanner) {
    return (
      <PopIn style={[styles.wrap, { top: insets.top + spacing.sm }]} pointerEvents="box-none">
        <Tappable
          accessibilityRole="button"
          onPress={() => {
            setSupportBanner(undefined);
            router.push({ pathname: '/support/[id]', params: { id: supportBanner.id } });
          }}
          style={[styles.card, styles.row]}
          testID="support-notification">
          <View style={[styles.icon, styles.iconCare]}>
            <Icon name="message-circle" size={18} color="textInverse" />
          </View>
          <View style={styles.flex}>
            <Text variant="bodyStrong">Réponse du support</Text>
            <Text variant="caption" color="textMuted" numberOfLines={1} raw>
              {tr('Ticket n° {0} · touchez pour lire la réponse', lang).replace('{0}', String(supportBanner.number))}
            </Text>
          </View>
        </Tappable>
      </PopIn>
    );
  }

  if (careBanner) {
    return (
      <PopIn style={[styles.wrap, { top: insets.top + spacing.sm }]} pointerEvents="box-none">
        <Tappable
          accessibilityRole="button"
          onPress={() => {
            setCareBanner(undefined);
            router.push({ pathname: '/mission/[id]', params: { id: careBanner.requestId } });
          }}
          style={[styles.card, styles.row]}
          testID="care-notification">
          <View style={[styles.icon, styles.iconCare]}>
            <Icon name="medical-bag" size={18} color="textInverse" />
          </View>
          <View style={styles.flex}>
            <Text variant="bodyStrong">Fiche de soins à lire</Text>
            <Text variant="caption" color="textMuted" numberOfLines={2}>
              {careBody(careBanner.petName)}
            </Text>
          </View>
        </Tappable>
      </PopIn>
    );
  }

  if (walkBanner) {
    return (
      <PopIn style={[styles.wrap, { top: insets.top + spacing.sm }]} pointerEvents="box-none">
        <Tappable
          accessibilityRole="button"
          onPress={() => {
            setWalkBanner(undefined);
            router.push({ pathname: '/mission/[id]', params: { id: walkBanner.requestId } });
          }}
          style={[styles.card, styles.row]}
          testID="walk-notification">
          <View style={[styles.icon, styles.iconWalk]}>
            <Icon name="dog" size={18} color="textInverse" />
          </View>
          <View style={styles.flex}>
            <Text variant="bodyStrong">Walk Update</Text>
            <Text variant="caption" color="textMuted" numberOfLines={1}>
              {walkBody(walkBanner.petName)}
            </Text>
          </View>
        </Tappable>
      </PopIn>
    );
  }

  if (!likeBanner) return null;
  return (
    <PopIn style={[styles.wrap, { top: insets.top + spacing.sm }]} pointerEvents="box-none">
      <Tappable
        accessibilityRole="button"
        onPress={() => {
          setLikeBanner(undefined);
          router.push({ pathname: '/pet/[id]', params: { id: localIdOf(likeBanner.petId) } });
        }}
        style={[styles.card, styles.row]}
        testID="like-notification">
        <View style={[styles.icon, styles.iconLike]}>
          <Icon name="heart-fill" size={18} color="textInverse" />
        </View>
        <View style={styles.flex}>
          <Text variant="bodyStrong">Nouveau j’aime</Text>
          <Text variant="caption" color="textMuted" numberOfLines={1}>
            {`${likeBanner.handle ? `@${likeBanner.handle}` : likeBanner.firstName} a aimé une photo de ${likeBanner.petName}`}
          </Text>
        </View>
      </Tappable>
    </PopIn>
  );
}

/** « Pistache a des soins à prendre en compte » (French key, translated on display). */
const careBody = (petName: string) => (petName ? `${petName} a des soins à prendre en compte` : 'Cet animal a des soins à prendre en compte');

/** « Des nouvelles de la promenade de Pistache » (French key, translated on display). */
const walkBody = (petName: string) => (petName ? `Des nouvelles de la promenade de ${petName}` : 'Des nouvelles de la promenade');

/** What the alert says (French keys, translated on display). */
function alertTexts(kind: 'cancelled' | 'closed', by: 'owner' | 'sitter', ended: boolean, who: string, day: string) {
  if (kind === 'cancelled') {
    return {
      title: 'Mission annulée',
      body: `${who} a annulé la mission du ${day}`,
      detail: by === 'sitter' ? 'Vous êtes remboursé intégralement, frais de service compris.' : undefined,
    };
  }
  if (by === 'sitter') {
    return ended
      ? { title: 'Mission terminée', body: `${who} a supprimé son compte : la mission du ${day} s’arrête.`, detail: 'Les jours restants et les frais de service vous sont remboursés.' }
      : { title: 'Mission annulée', body: `${who} a supprimé son compte : la mission du ${day} est annulée.`, detail: 'Vous êtes remboursé intégralement, frais de service compris.' };
  }
  return ended
    ? { title: 'Mission terminée', body: `${who} a supprimé son compte : la mission du ${day} est terminée.`, detail: 'Vous êtes payé pour la totalité de la mission.' }
    : { title: 'Mission annulée', body: `${who} a supprimé son compte : la mission du ${day} est annulée.`, detail: 'Les règles d’annulation s’appliquent : vous recevez les frais d’annulation éventuels.' };
}

const styles = themedStyles(() => ({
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
  iconWalk: { backgroundColor: colors.success },
  iconCare: { backgroundColor: colors.warning },
}));

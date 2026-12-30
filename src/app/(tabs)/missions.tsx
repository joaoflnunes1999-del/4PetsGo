import { ClubBadge } from '@/components/club/ClubBadge';
import { ProToolLink } from '@/components/pro/ProToolLink';
import { WalletSection } from '@/components/wallet/WalletSection';
import { prioritizeClub } from '@/features/club/club';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { browserNotificationsState, enableBrowserNotifications } from '@/components/notifications/RequestNotifier';
import { SitterAvatar } from '@/components/sitters/SitterAvatar';
import { Badge, Button, Card, EmptyState, Icon, LoadingReveal, Screen, SkeletonCard, Text } from '@/components/ui';
import { useSyncStatus } from '@/store/syncStatus';
import { STAGE_BADGE, stageOf } from '@/features/booking/labels';
import { agreedOffer, agreedPriceCents, currentOffer, turnOf } from '@/features/booking/negotiation';
import { SERVICE_LABELS, formatMoney } from '@/features/pricing/pricing';
import { commissionRateFor, sitterNetCents } from '@/features/pricing/sitterShare';
import { formatRange } from '@/lib/dates';
import { findSitter, useAppStore } from '@/store/useAppStore';
import { colors, layout, spacing, themedStyles } from '@/theme';
import { refreshAll } from '@/store/accountSync';

export default function MissionsTab() {
  const role = useAppStore((s) => s.role);
  const requests = useAppStore((s) => s.requests);
  const chats = useAppStore((s) => s.chats);
  const pets = useAppStore((s) => s.pets);
  const mySitter = useAppStore((s) => s.mySitter);
  const refreshExpiry = useAppStore((s) => s.refreshExpiry);
  useEffect(() => refreshExpiry(), [refreshExpiry]);

  const isSitter = role === 'sitter';
  // Web app: offer the browser's notifications once (a new request or an answer then shows even in another tab).
  const [notifState, setNotifState] = useState(browserNotificationsState);
  // A Pet Sitter sees every amount with their commission already taken off.
  const shown = (cents: number) => (isSitter && mySitter ? sitterNetCents(cents, commissionRateFor(mySitter.pawPoints, mySitter.proUntil)) : cents);
  // Pet Sitter: the open requests of Owner Club members come first, with the crown (founder's decision, 03/12/2026).
  const visible = isSitter ? prioritizeClub(requests.filter((r) => r.threads.some((t) => t.sitterId === mySitter?.id))) : requests;

  const load = useSyncStatus((s) => s.requests);
  return (
    <Screen
      onRefresh={refreshAll}
      hero={{
        title: isSitter ? 'Demandes' : 'Missions',
      }}>
      {/* The wallet at the top of Demandes (moved from the Profile, 10/12/2026), « Mes clients » (Pro) right under its card. */}
      {isSitter ? (
        <WalletSection>
          <ProToolLink tool="clients" />
        </WalletSection>
      ) : null}
      {notifState === 'default' ? (
        <Card style={styles.notif} testID="notifications-card">
          <Icon name="bell" size={20} color="primary" />
          <Text variant="callout" style={styles.flex}>
            {isSitter ? 'Soyez prévenu dès qu’une demande arrive.' : 'Soyez prévenu dès qu’un Pet Sitter répond.'}
          </Text>
          <Button label="Activer" size="sm" onPress={async () => setNotifState((await enableBrowserNotifications()) ? 'granted' : browserNotificationsState())} testID="notifications-enable" />
        </Card>
      ) : null}
      <LoadingReveal loading={visible.length === 0 && load === 'loading'} skeleton={MISSION_SKELETON} style={styles.list} testID="missions-loading">
      {visible.length === 0 && load === 'error' ? (
        <EmptyState icon="wifi-off" title="Connexion impossible" body="Vos demandes n’ont pas pu être chargées. Vérifiez votre connexion internet, puis réessayez.">
          <Button label="Réessayer" icon="refresh-cw" onPress={refreshAll} testID="missions-retry" />
        </EmptyState>
      ) : visible.length === 0 ? (
        isSitter ? (
          <EmptyState
            icon="inbox"
            title="Aucune demande pour l’instant"
            body="Les demandes des propriétaires apparaissent ici. Vous pourrez accepter, refuser ou faire jusqu’à 3 contre-propositions."
          />
        ) : (
          <EmptyState icon="calendar" title="Aucune mission" body="Trouvez un Pet Sitter et envoyez votre première demande.">
            <Button label="Rechercher un Pet Sitter" onPress={() => router.push('/search')} testID="missions-search" />
          </EmptyState>
        )
      ) : (
        visible.map((r) => {
          const badge = STAGE_BADGE[stageOf(r, chats)];
          // Pet Sitter: the Owner's pets come with the request from the server.
          const names = (pets.some((p) => r.petIds.includes(p.id)) ? pets.filter((p) => r.petIds.includes(p.id)) : (r.petSummaries ?? [])).map((p) => p.name).join(', ');
          const locked = r.lockedSitterId ? findSitter(r.lockedSitterId, mySitter) : undefined;
          const agreed = agreedOffer(r);
          const waitingOnMe = r.threads.filter((t) => turnOf(t) === (isSitter ? 'sitter' : 'owner')).length;
          const best = r.threads
            .map((t) => currentOffer(t))
            .filter((o) => o && o.status === 'pending')
            .sort((a, b) => a!.priceCents - b!.priceCents)[0];
          return (
            <Card key={r.id} onPress={() => router.push({ pathname: '/request/[id]', params: { id: r.id } })} style={styles.card} testID={`mission-${r.id}`}>
              <View style={styles.top}>
                <View style={styles.flex}>
                  <Text variant="title">{names}</Text>
                  <Text variant="caption" color="textMuted">
                    {SERVICE_LABELS[r.service]}
                  </Text>
                </View>
                {isSitter && r.ownerClub ? <ClubBadge testID={`mission-club-${r.id}`} /> : null}
                <Badge label={badge.label} tone={badge.tone} />
              </View>
              <View style={styles.row}>
                <Icon name="calendar" size={14} color="textMuted" />
                <Text variant="callout" color="textMuted">
                  {formatRange(r.startDate, r.service === 'dogWalking' ? 1 : r.days)}
                </Text>
              </View>
              <View style={styles.divider} />
              {locked && agreed ? (
                <View style={styles.row}>
                  <SitterAvatar sitter={locked} size={36} />
                  <View style={styles.flex}>
                    <Text variant="bodyStrong">Avec {locked.firstName}</Text>
                    <Text variant="caption" color="textMuted">
                      {r.id}
                    </Text>
                  </View>
                  <Text variant="displayS">{formatMoney(shown(agreedPriceCents(r) ?? agreed.priceCents), r.currency)}</Text>
                </View>
              ) : r.status === 'open' ? (
                <Text variant="callout" color={waitingOnMe ? 'accentStrong' : 'textMuted'}>
                  {waitingOnMe
                    ? `${waitingOnMe} réponse${waitingOnMe > 1 ? 's' : ''} attend${waitingOnMe > 1 ? 'ent' : ''} votre décision`
                    : `${r.threads.length} Pet Sitter${r.threads.length > 1 ? 's' : ''} contacté${r.threads.length > 1 ? 's' : ''}`}
                  {best ? ` · dès ${formatMoney(shown(best.priceCents), r.currency)}` : ''}
                </Text>
              ) : null}
            </Card>
          );
        })
      )}
      </LoadingReveal>
    </Screen>
  );
}

/** The shape of three mission cards: names, service, dates, then the price line. */
const MISSION_SKELETON = (
  <>
    {[0, 1, 2].map((i) => (
      <SkeletonCard key={i} lines={['55%', '30%', '45%', '70%']} />
    ))}
  </>
);

const styles = themedStyles(() => ({
  notif: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  card: { gap: spacing.sm },
  list: { gap: layout.sectionGap },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginVertical: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
}));

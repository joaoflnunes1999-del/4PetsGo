import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { SitterAvatar } from '@/components/sitters/SitterAvatar';
import { Badge, Button, Card, Icon, Text, Tappable } from '@/components/ui';
import type { BookingRequest, NegotiationThread, OfferParty, OfferStatus, SitterProfile, ThreadStatus } from '@/domain/types';
import { currentOffer, offersLeft, turnOf, type NegotiationAction } from '@/features/booking/negotiation';
import { EXTRA_MIN_CENTS, extraInfo, stayCents } from '@/features/extras/extras';
import { formatMoney } from '@/features/pricing/pricing';
import { useT } from '@/i18n';
import { priceForNet, sitterNetCents } from '@/features/pricing/sitterShare';
import { formatDateTime, formatTimeLeft } from '@/lib/dates';
import { colors, radius, spacing } from '@/theme';

import { CounterOfferSheet } from './CounterOfferSheet';

const THREAD_BADGE: Record<ThreadStatus, { label: string; tone: 'primary' | 'success' | 'muted' | 'warning' | 'danger' }> = {
  negotiating: { label: 'En négociation', tone: 'primary' },
  agreed: { label: 'Accord', tone: 'success' },
  declined: { label: 'Refusée', tone: 'danger' },
  expired: { label: 'Expirée', tone: 'warning' },
  closed: { label: 'Clôturée', tone: 'muted' },
};

const OFFER_STATUS: Record<OfferStatus, string> = {
  pending: 'en attente',
  countered: 'contre-proposée',
  accepted: 'acceptée',
  declined: 'refusée',
  expired: 'expirée',
  superseded: 'clôturée',
};

type Props = {
  request: BookingRequest;
  thread: NegotiationThread;
  sitter: SitterProfile;
  /** Who is using the app. */
  viewer: OfferParty;
  floorCents: number;
  /** Returns an error message, if any (the server answers asynchronously). */
  onAction: (party: OfferParty, action: NegotiationAction) => string | undefined | Promise<string | undefined>;
  /** Phase 1 only: lets the tester answer on behalf of the demo sitter. */
  demo?: boolean;
  /** Pet Sitter viewing: their commission rate. Every amount is then shown with the commission already taken off. */
  commissionRate?: number;
};

export function ThreadCard({ request, thread, sitter, viewer, floorCents, onAction, demo, commissionRate }: Props) {
  const [counterFor, setCounterFor] = useState<OfferParty>();
  const [error, setError] = useState<string>();
  const [historyOpen, setHistoryOpen] = useState(false);
  const offer = currentOffer(thread);
  const turn = turnOf(thread);
  const cur = request.currency;
  // The Pet Sitter only sees what they will receive; the Owner sees the price they pay (founder's decision, 02/12/2026).
  const net = viewer === 'sitter' && commissionRate !== undefined;
  const shown = (cents: number) => (net ? sitterNetCents(cents, commissionRate!) : cents);
  const label = (by: OfferParty) => (by === viewer ? 'Vous' : by === 'sitter' ? sitter.firstName : 'Le propriétaire');
  const [busy, setBusy] = useState(false);
  const t = useT();
  const run = async (party: OfferParty, action: NegotiationAction) => {
    if (busy) return 'Un instant…';
    setBusy(true);
    const e = await onAction(party, action);
    setBusy(false);
    setError(e);
    return e;
  };

  const actionsFor = (party: OfferParty, isDemo: boolean) => (
    <View style={[styles.actions, isDemo ? styles.demo : null]}>
      {isDemo ? (
        <View style={styles.demoHead}>
          <Icon name="tool" size={14} color="info" />
          <Text variant="label" color="info">
            Mode démo · Répondre en tant que {sitter.firstName}
          </Text>
        </View>
      ) : null}
      {/* UX laws 7 and 8: Accept is the one strong action, full width (the biggest target); the others are quieter. */}
      <Button
        label={`Accepter ${formatMoney(isDemo ? offer!.priceCents : shown(offer!.priceCents), cur)}`}
        icon="check"
        loading={busy}
        onPress={() => run(party, { type: 'accept' })}
        testID={`${isDemo ? 'demo' : 'me'}-accept-${sitter.id}`}
      />
      <View style={styles.row}>
        <Button
          label="Contre-proposer"
          variant="secondary"
          size="sm"
          disabled={offersLeft(thread, party) === 0}
          onPress={() => setCounterFor(party)}
          style={styles.flex}
          testID={`${isDemo ? 'demo' : 'me'}-counter-${sitter.id}`}
        />
        <Button
          label="Refuser"
          variant="ghost"
          size="sm"
          onPress={() => run(party, { type: 'decline' })}
          style={styles.flex}
          testID={`${isDemo ? 'demo' : 'me'}-decline-${sitter.id}`}
        />
      </View>
      {offersLeft(thread, party) === 0 ? (
        <Text variant="caption" color="textMuted" align="center">
          Nombre maximum de propositions atteint : acceptez ou refusez la dernière offre.
        </Text>
      ) : null}
    </View>
  );

  return (
    <Card style={[styles.card, thread.status === 'agreed' ? styles.agreed : null]}>
      <View style={styles.head}>
        <SitterAvatar sitter={sitter} size={48} />
        <View style={styles.flex}>
          <Text variant="title">{sitter.firstName}</Text>
          <Text variant="caption" color="textMuted">
            {thread.offers.length} proposition{thread.offers.length > 1 ? 's' : ''}
          </Text>
        </View>
        <Badge label={THREAD_BADGE[thread.status].label} tone={THREAD_BADGE[thread.status].tone} />
      </View>

      {offer ? (
        <View style={styles.price} testID={`thread-price-${sitter.id}`}>
          <Text variant="displayM" style={thread.status === 'agreed' ? styles.priceAgreed : null}>
            {formatMoney(shown(offer.priceCents), cur)}
          </Text>
          {/* « Ma vitrine » extras: the stay and each extra, priced apart (founder's decision, 03/12/2026). */}
          {thread.extras?.length ? (
            <View style={styles.breakdown} testID={`thread-extras-${sitter.id}`}>
              <Text variant="caption" color="textMuted" raw>
                {`${t('Garde')} · ${formatMoney(shown(stayCents(offer.priceCents, thread.extras, offer.extraPrices)), cur)}`}
              </Text>
              {thread.extras.map((e) => {
                const unit = offer.extraPrices?.[e.key] ?? 0;
                return (
                  <Text key={e.key} variant="caption" color="textMuted" raw testID={`thread-extra-${sitter.id}-${e.key}`}>
                    {extraInfo(e.key).kind === 'unit'
                      ? `${t(extraInfo(e.key).label)} × ${e.qty} · ${formatMoney(shown(unit), cur)} ${t('l’unité')}`
                      : `${t(extraInfo(e.key).label)} · ${formatMoney(shown(unit), cur)} ${t('pour le séjour')}`}
                  </Text>
                );
              })}
            </View>
          ) : null}
          {net ? (
            <Text variant="caption" color="success" testID={`thread-net-${sitter.id}`}>
              Montant que vous recevrez
            </Text>
          ) : null}
          <Text variant="caption" color="textMuted">
            {thread.status === 'agreed' ? 'Prix convenu' : `Proposé par ${label(offer.by) === 'Vous' ? 'vous' : label(offer.by)}`}
            {offer.status === 'pending' ? ` · ${formatTimeLeft(offer.expiresAt)}` : ''}
          </Text>
        </View>
      ) : null}

      <Tappable
        accessibilityRole="button"
        accessibilityState={{ expanded: historyOpen }}
        onPress={() => setHistoryOpen((v) => !v)}
        style={styles.historyToggle}
        testID={`thread-history-${sitter.id}`}>
        <Text variant="callout" color="primary">
          {historyOpen ? 'Masquer l’historique' : `Voir l’historique (${thread.offers.length})`}
        </Text>
        <Icon name={historyOpen ? 'chevron-up' : 'chevron-down'} size={16} color="primary" />
      </Tappable>

      {historyOpen ? (
        <View style={styles.timeline}>
          {thread.offers.map((o, i) => (
            <View key={o.id} style={styles.offer}>
              <View style={[styles.dot, o.status === 'accepted' ? styles.dotOn : null]} />
              <View style={styles.flex}>
                <Text variant="callout">
                  <Text variant="bodyStrong">{label(o.by)}</Text>
                  {i === 0 ? ' · demande initiale' : ' · contre-proposition'} · {formatMoney(shown(o.priceCents), cur)}
                </Text>
                <Text variant="caption" color="textMuted">
                  {formatDateTime(o.createdAt)} · {o.status === 'pending' ? formatTimeLeft(o.expiresAt) : OFFER_STATUS[o.status]}
                </Text>
                {o.message ? (
                  <Text variant="caption" color="textMuted" numberOfLines={3}>
                    « {o.message} »
                  </Text>
                ) : null}
              </View>
            </View>
          ))}
        </View>
      ) : null}

      {turn === viewer && offer ? actionsFor(viewer, false) : null}
      {turn && turn !== viewer && offer ? (
        <Text variant="caption" color="textMuted">
          {turn === 'sitter' ? `En attente de la réponse de ${sitter.firstName} · ${formatTimeLeft(offer.expiresAt)}` : `En attente de la réponse du propriétaire · ${formatTimeLeft(offer.expiresAt)}`}
        </Text>
      ) : null}
      {demo && turn && turn !== viewer && offer ? actionsFor(turn, true) : null}
      {error ? (
        <Text variant="caption" color="danger">
          {error}
        </Text>
      ) : null}

      {offer && counterFor ? (
        <CounterOfferSheet
          visible={!!counterFor}
          onClose={() => setCounterFor(undefined)}
          currency={cur}
          // The Pet Sitter types the amount they want to receive; it becomes the Owner's price (never under the minimum).
          floorCents={net && counterFor === viewer ? shown(floorCents) : floorCents}
          currentCents={(net && counterFor === viewer ? shown : (c: number) => c)(stayCents(offer.priceCents, thread.extras, offer.extraPrices))}
          netAmounts={net && counterFor === viewer}
          extras={thread.extras}
          currentExtraPrices={
            net && counterFor === viewer
              ? Object.fromEntries(Object.entries(offer.extraPrices ?? {}).map(([k, v]) => [k, shown(v ?? 0)]))
              : offer.extraPrices
          }
          extraFloorCents={net && counterFor === viewer ? shown(EXTRA_MIN_CENTS) : EXTRA_MIN_CENTS}
          offersLeft={offersLeft(thread, counterFor)}
          title={counterFor === viewer ? 'Votre contre-proposition' : `Contre-proposition de ${sitter.firstName}`}
          onSubmit={(cents, extraPrices) => {
            const own = net && counterFor === viewer;
            return run(counterFor, {
              type: 'counter',
              priceCents: own ? Math.max(priceForNet(cents, commissionRate!), floorCents) : cents,
              extraPrices: own
                ? Object.fromEntries(Object.entries(extraPrices).map(([k, v]) => [k, Math.max(priceForNet(v ?? 0, commissionRate!), EXTRA_MIN_CENTS)]))
                : extraPrices,
            });
          }}
        />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  agreed: { borderWidth: 1.5, borderColor: colors.success },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: spacing.sm },
  price: { gap: spacing.xxs, paddingVertical: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: colors.surfaceMuted },
  priceAgreed: { color: colors.success },
  breakdown: { gap: 2 },
  historyToggle: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, alignSelf: 'flex-start' },
  timeline: { gap: spacing.md, paddingLeft: spacing.xs },
  offer: { flexDirection: 'row', gap: spacing.md },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.border, marginTop: 6 },
  dotOn: { backgroundColor: colors.success },
  actions: { gap: spacing.sm },
  demo: { backgroundColor: colors.infoSoft, padding: spacing.md, borderRadius: radius.md },
  demoHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
});

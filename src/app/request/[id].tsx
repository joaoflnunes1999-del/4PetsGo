import { router, useLocalSearchParams } from 'expo-router';
import { AddressMissing, AddressNotice } from '@/components/address/AddressNotice';
import { AddToCalendar } from '@/components/calendar/AddToCalendar';
import { ReportSheet } from '@/components/support/ReportSheet';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';

import { PriceBreakdown } from '@/components/booking/PriceBreakdown';
import { ThreadCard } from '@/components/booking/ThreadCard';
import { PawCoin } from '@/components/levels/PawCoin';
import { PetAvatar } from '@/components/pets/PetAvatar';
import { Badge, Button, Card, ConfirmSheet, EmptyState, Icon, Screen, Tappable, Text } from '@/components/ui';
import { ClubBadge } from '@/components/club/ClubBadge';
import type { OfferParty } from '@/domain/types';
import { STAGE_BADGE, requestStage } from '@/features/booking/labels';
import { agreedOffer, agreedPriceCents } from '@/features/booking/negotiation';
import { floorFor, quoteFor } from '@/features/booking/requestPricing';
import { missionPawPoints } from '@/features/levels/levels';
import { SERVICE_LABELS, formatMoney } from '@/features/pricing/pricing';
import { commissionRateFor } from '@/features/pricing/sitterShare';
import { CITIES, getCity } from '@/features/sitters/cities';
import { formatDay, formatRange } from '@/lib/dates';
import { findSitter, useAppStore } from '@/store/useAppStore';
import { colors, radius, spacing, themedStyles } from '@/theme';
import { isClubActive } from '@/features/club/club';
import { isSupabaseConfigured } from '@/lib/supabase';
import { DEMO_MODE } from '@/config/demo';
import { paymentsEnabled } from '@/lib/payments';
import { cancellationRefundRate } from '@/features/booking/cancellation';
import { trialCancellation } from '@/features/booking/trialNight';
import { cancelMissionAny, confirmMissionAny, payMissionAny } from '@/store/missions';
import { CancellationTerms } from '@/components/booking/CancellationTerms';
import { StatusNotice } from '@/components/sitters/SitterBadges';
import { cancelAny, respondAny } from '@/store/requests';
import { speciesIcon } from '@/features/pets/species';
import { getBreed } from '@/features/pets/breeds';
import { petDetails } from '@/features/pets/labels';
import { useT } from '@/i18n';


export default function RequestDetail() {
  const t = useT();
  const { id, paid } = useLocalSearchParams<{ id: string; paid?: string }>();
  const request = useAppStore((s) => s.requests.find((r) => r.id === id));
  const allPets = useAppStore((s) => s.pets);
  const owner = useAppStore((s) => s.owner);
  const role = useAppStore((s) => s.role);
  const mySitter = useAppStore((s) => s.mySitter);
  const myAddress = useAppStore((s) => s.myAddress);
  const { refreshExpiry } = useAppStore.getState();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [confirming, setConfirming] = useState(false);
  // « J'ai lu les conditions d'annulation » must be ticked before paying (founder's decision, 06/12/2026).
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [confirmError, setConfirmError] = useState<string>();
  const hasChat = useAppStore((s) => !!s.chats[id]);
  const chatStatus = useAppStore((s) => s.chats[id]?.status);
  const missionId = useAppStore((s) => s.chats[id]?.remote?.missionId);
  const [reportOpen, setReportOpen] = useState(false);
  const chatTrial = useAppStore((s) => s.chats[id]?.trial);
  const [confirmMissionCancel, setConfirmMissionCancel] = useState(false);
  const isRemote = useAppStore((s) => !!s.requests.find((r) => r.id === id)?.remote);
  // Stripe switched on: the Owner confirms by paying (the paid webhook confirms the mission on the server, and
  // Supabase Realtime brings the confirmed mission and its chat here: nothing is asked again on a timer).
  const [payments, setPayments] = useState(false);
  const paying = paid === '1' && !hasChat;

  useEffect(() => {
    if (isRemote && role !== 'sitter') void paymentsEnabled().then(setPayments);
  }, [isRemote, role]);

  useEffect(() => {
    refreshExpiry();
    const t = setInterval(refreshExpiry, 60_000);
    return () => clearInterval(t);
  }, [refreshExpiry]);

  // The Pet Sitter has no Owner profile on their device: a request from the server carries what they need.
  if (!request || (!owner && !request.remote)) {
    return (
      <Screen back>
        <EmptyState icon="inbox" title="Demande introuvable" body="Elle a peut-être été supprimée de cet appareil." />
      </Screen>
    );
  }

  const viewer: OfferParty = role === 'sitter' ? 'sitter' : 'owner';
  const pets = allPets.filter((p) => request.petIds.includes(p.id));
  // Minimum price: the server's (requests on the server), otherwise computed from the pets on this device.
  const floor = request.floorCents ?? floorFor({ service: request.service, country: request.country, pets, days: request.days });
  const origin = owner ? getCity(owner.cityId) : CITIES.find((c) => c.country === request.country)!;
  const lockedSitter = request.lockedSitterId ? findSitter(request.lockedSitterId, mySitter) : undefined;
  const agreed = agreedOffer(request);
  // Owner Club member: 2 % fee instead of 10 % (founder's decisions of 03/12/2026 and 29/12/2026).
  const member = viewer === 'owner' && isClubActive(owner);
  const q = lockedSitter && agreed ? quoteFor({ request, sitter: lockedSitter, priceCents: agreed.priceCents, origin, ownerClub: member }) : undefined;
  const threads =
    viewer === 'sitter' ? request.threads.filter((t) => t.sitterId === mySitter?.id) : request.threads;
  // Agreed thread first, then active ones.
  const order = { agreed: 0, negotiating: 1, declined: 2, expired: 3, closed: 4 } as const;
  const sorted = [...threads].sort((a, b) => order[a.status] - order[b.status]);
  const stage = requestStage(request.status, hasChat);
  const badge = STAGE_BADGE[stage];

  return (
    <Screen back title="Mission">
      <View style={styles.idRow}>
        <View style={styles.flex}>
          <Text variant="label" color="textMuted">
            Identifiant de mission
          </Text>
          <Text variant="displayS" selectable testID="mission-id">
            {request.id}
          </Text>
        </View>
        <Badge label={badge.label} tone={badge.tone} />
      </View>

      <Card style={styles.gap}>
        <View style={styles.row}>
          <Icon name="briefcase" size={16} color="primary" />
          <Text variant="bodyStrong">{SERVICE_LABELS[request.service]}</Text>
        </View>
        <View style={styles.row}>
          <Icon name="calendar" size={16} color="primary" />
          <Text variant="callout">
            {formatRange(request.startDate, request.service === 'dogWalking' ? 1 : request.days)}
            {request.service === 'dogWalking' ? ` · ${request.days} promenade${request.days > 1 ? 's' : ''}` : ` · ${request.days} jour${request.days > 1 ? 's' : ''}`}
          </Text>
        </View>
        {request.trialDate ? (
          <View style={styles.row} testID="request-trial">
            <Icon name="weather-night" size={16} color="primary" />
            <Text variant="callout">{`Nuit d’essai · ${formatDay(request.trialDate)}`}</Text>
          </View>
        ) : null}
        <View style={styles.pets}>
          {pets.map((p) => (
            <View key={p.id} style={styles.row}>
              <PetAvatar pet={p} size={30} />
              <Text variant="callout" raw testID={`request-pet-name-${p.id}`}>
                {`${p.name} (${petDetails(t(getBreed(p.breedId).name), p.weightKg)})`}
              </Text>
            </View>
          ))}
          {/* Pet Sitter: the Owner's pets come with the request from the server. */}
          {!pets.length
            ? (request.petSummaries ?? []).map((p) => (
                // Opens the pet's public profile and gallery (photos can be liked).
                <Tappable
                  key={p.id}
                  accessibilityRole="link"
                  onPress={() => router.push({ pathname: '/animal/[id]', params: { id: p.id } })}
                  style={styles.row}
                  testID={`request-pet-${p.id}`}>
                  <Icon name={speciesIcon(p.species)} size={18} color="primary" />
                  <Text variant="callout" color="primary" raw testID={`request-pet-name-${p.id}`}>
                    {`${p.name} (${petDetails(t(getBreed(p.breedId).name), p.weightKg)})`}
                  </Text>
                  <Icon name="chevron-right" size={14} color="primary" />
                </Tappable>
              ))
            : null}
        </View>
        {viewer === 'sitter' && request.ownerName ? (
          <View style={styles.ownerRow}>
            <Text variant="caption" color="textMuted" testID="request-owner">
              {`Demande de @${request.ownerName}`}
            </Text>
            {request.ownerClub ? <ClubBadge testID="request-owner-club" /> : null}
          </View>
        ) : null}
      </Card>

      {request.status === 'locked' && lockedSitter && q ? (
        <Card tone="primarySoft" style={styles.gap} testID="locked-card">
          <View style={styles.row}>
            <Icon name="lock" size={18} color="primary" />
            <Text variant="title">Accord trouvé avec {lockedSitter.firstName}</Text>
          </View>
          {/* Accepted = confirmée, waiting for the payment; paid = verrouillée (founder's decision, 02/12/2026). */}
          <Text variant="callout" color="textMuted" testID={`stage-note-${stage}`}>
            {stage === 'locked'
              ? 'Paiement reçu : la mission est verrouillée. Aucun autre Pet Sitter ne peut plus l’accepter.'
              : viewer === 'owner'
                ? 'Mission confirmée : le Pet Sitter a accepté. Payez pour la verrouiller ; les autres propositions sont clôturées.'
                : 'Mission confirmée : en attente du paiement du propriétaire.'}
          </Text>
          {viewer === 'owner' ? (
            <PriceBreakdown q={q} club={member} trialCents={request.trialDate ? agreed?.trialCents : undefined} />
          ) : (
            // The Pet Sitter sees only what they will receive (commission already taken off).
            <View style={styles.row} testID="sitter-payout">
              <Text variant="bodyStrong" style={styles.flex}>
                Vous recevrez
              </Text>
              <Text variant="number">{formatMoney(q.sitterPayoutCents, q.currency)}</Text>
            </View>
          )}
          <View style={styles.row}>
            <PawCoin size={18} />
            <Text variant="caption" color="textMuted" style={styles.flex}>
              {lockedSitter.firstName} gagnera {missionPawPoints({ ownerClub: member, firstMission: lockedSitter.completedMissions === 0 })} Paw Points à la fin de la mission.
            </Text>
          </View>
          {/* The Owner Club card (PRD §3.8): small, never blocking, with the real price of this mission. */}
          {viewer === 'owner' && !member && !hasChat && q.ownerClubSavingsCents > 0 && (Platform.OS === 'web' || !isSupabaseConfigured) ? (
            <Tappable accessibilityRole="button" onPress={() => router.push('/owner-club')} style={styles.clubOffer} testID="club-offer">
              <Icon name="crown" size={20} color="accent" />
              <Text variant="caption" style={styles.flex}>
                {`Avec l’Owner Club, cette mission vous coûterait ${formatMoney(q.ownerClubTotalCents, q.currency)} au lieu de ${formatMoney(q.ownerTotalCents, q.currency)}, et jusqu’à 24 h avant, vous pourriez l’annuler et être remboursé à 100 %.`}
              </Text>
              <Icon name="chevron-right" size={16} color="textSubtle" />
            </Tappable>
          ) : null}
          {hasChat ? (
            <>
              <Button label="Ouvrir le chat de la mission" icon="message-circle" onPress={() => router.push({ pathname: '/mission/[id]', params: { id: request.id } })} testID="open-chat" />
              {/* Confirmed mission: one event in the member's calendar, with the other party's address (09/12/2026). */}
              {chatStatus === 'confirmed' || chatStatus === 'in_progress' ? (
                <AddToCalendar
                  request={request}
                  viewer={viewer}
                  otherHandle={viewer === 'owner' ? lockedSitter.handle : request.ownerName}
                  petNames={pets.length ? pets.map((p) => p.name) : (request.petSummaries ?? []).map((p) => p.name)}
                />
              ) : null}
              {/* Support (31/12/2026): a problem with this mission goes to the 4PetsGo team, with its facts. */}
              {missionId ? (
                <>
                  <Button label="Signaler un problème" icon="flag" variant="ghost" onPress={() => setReportOpen(true)} testID="mission-report" />
                  <ReportSheet
                    visible={reportOpen}
                    onClose={() => setReportOpen(false)}
                    mission={{ id: missionId, start: request.startDate, otherHandle: viewer === 'owner' ? lockedSitter.handle : request.ownerName }}
                  />
                </>
              ) : null}
            </>
          ) : viewer === 'owner' ? (
            <>
              {paying ? (
                <View style={styles.row} testID="payment-confirming">
                  <Icon name="loader" size={16} color="primary" />
                  <Text variant="callout" style={styles.flex}>
                    Paiement reçu. Confirmation de la mission en cours…
                  </Text>
                </View>
              ) : (
                <>
                {/* The Pet Sitter receives the Owner's address once confirmed: none yet, no payment (09/12/2026). */}
                {myAddress ? <AddressNotice role="owner" testID="pay-address-notice" /> : <AddressMissing role="owner" testID="pay-address-missing" />}
                {/* Who the Owner contracts with, said before paying (legal review of 31/12/2026). */}
                <StatusNotice sitter={lockedSitter} />
                {/* Said before paying (legal review of 31/12/2026): 4PetsGo provides no insurance. */}
                <View style={styles.row} testID="pay-insurance-note">
                  <Icon name="shield" size={16} color="textMuted" />
                  <Text variant="caption" color="textMuted" style={styles.flex}>
                    4PetsGo ne fournit pas d’assurance. Le Pet Sitter doit être couvert par sa propre assurance responsabilité civile pendant la mission.
                  </Text>
                </View>
                <CancellationTerms
                  startDate={request.startDate}
                  trialDate={request.trialDate && agreed?.trialCents !== undefined ? request.trialDate : undefined}
                  club={member}
                  accepted={termsAccepted}
                  onToggle={() => setTermsAccepted(!termsAccepted)}
                />
                <Button
                  label={payments && q ? `Payer ${formatMoney(q.ownerTotalCents, q.currency)}` : 'Confirmer la mission'}
                  disabled={!termsAccepted || !myAddress}
                  icon={payments ? 'credit-card' : 'check-circle'}
                  loading={confirming}
                  onPress={async () => {
                    if (confirming) return;
                    setConfirming(true);
                    setConfirmError(undefined);
                    if (payments) {
                      const r = await payMissionAny(request.id);
                      if (!r.ok) setConfirmError(r.error);
                      setConfirming(false);
                      return;
                    }
                    const r = await confirmMissionAny(request.id);
                    setConfirming(false);
                    setConfirmError(r.ok ? undefined : r.error);
                    if (r.ok) router.push({ pathname: '/mission/[id]', params: { id: request.id } });
                  }}
                  testID="confirm-mission"
                />
                </>
              )}
              {payments && !paying ? (
                <View style={styles.row} testID="payment-held-note">
                  <Icon name="shield" size={16} color="textMuted" />
                  <Text variant="caption" color="textMuted" style={styles.flex}>
                    Votre paiement est conservé par notre prestataire de paiement, Stripe, puis versé au Pet Sitter à la fin de la mission.
                  </Text>
                </View>
              ) : null}
              {confirmError || paid === '0' ? (
                <Text variant="caption" color="danger">
                  {confirmError ?? 'Paiement annulé. Vous pouvez réessayer quand vous voulez.'}
                </Text>
              ) : null}
            </>
          ) : (
            // Pet Sitter: the chat (and the hand-over codes) open as soon as the Owner confirms the mission.
            <View style={styles.row} testID="awaiting-confirmation">
              <Icon name="clock" size={16} color="textMuted" />
              <Text variant="caption" color="textMuted" style={styles.flex}>
                {request.service === 'boarding'
                  ? 'Le chat et les codes de remise s’ouvrent dès que le propriétaire confirme la mission.'
                  : 'Le chat s’ouvre dès que le propriétaire confirme la mission. Vous commencerez la mission dans le chat, sans code.'}
              </Text>
            </View>
          )}
        </Card>
      ) : null}

      {/* Before the hand-over, either party can cancel the mission (refund rules applied by the server). */}
      {request.status === 'locked' && (!hasChat || chatStatus === 'confirmed') ? (
        <Button label="Annuler la mission" variant="ghost" icon="x-circle" onPress={() => setConfirmMissionCancel(true)} testID="mission-cancel" />
      ) : null}

      {request.status === 'cancelled' && request.lockedSitterId ? (
        <Card tone="muted" testID="mission-cancelled">
          <Text variant="callout">Mission annulée. Si un paiement a été fait, le remboursement part automatiquement sur la carte utilisée.</Text>
        </Card>
      ) : null}

      {request.status === 'expired' ? (
        <Card tone="muted">
          <Text variant="callout">Aucun accord n’a été trouvé dans les délais. Vous pouvez lancer une nouvelle recherche.</Text>
        </Card>
      ) : null}

      <Text variant="title">{viewer === 'owner' ? 'Propositions des Pet Sitters' : 'Votre négociation'}</Text>
      {sorted.map((t) => {
        const sitter = findSitter(t.sitterId, mySitter);
        if (!sitter) return null;
        return (
          <ThreadCard
            key={t.sitterId}
            request={request}
            thread={t}
            sitter={sitter}
            viewer={viewer}
            floorCents={floor}
            commissionRate={viewer === 'sitter' && mySitter ? commissionRateFor(mySitter.pawPoints, mySitter.proUntil) : undefined}
            demo={DEMO_MODE && viewer === 'owner' && sitter.id !== mySitter?.id}
            onAction={async (party, action) => {
              const res = await respondAny({ requestId: request.id, sitterId: t.sitterId, party, action, floorCents: floor });
              return res.ok ? undefined : res.error;
            }}
          />
        );
      })}

      {request.status === 'open' && viewer === 'owner' ? (
        <Button label="Annuler la demande" variant="ghost" icon="x-circle" onPress={() => setConfirmCancel(true)} testID="request-cancel" />
      ) : null}
      {request.status !== 'open' ? (
        <Button label="Voir mes missions" variant="secondary" onPress={() => router.replace('/missions')} />
      ) : null}

      <ConfirmSheet
        visible={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        title="Annuler cette demande ?"
        message="Toutes les propositions en cours seront clôturées."
        confirmLabel="Annuler la demande"
        destructive
        onConfirm={() => void cancelAny(request.id)}
      />
      <ConfirmSheet
        visible={confirmMissionCancel}
        onClose={() => setConfirmMissionCancel(false)}
        title="Annuler cette mission ?"
        message={cancelMissionMessage({
          viewer,
          paid: hasChat,
          startDate: request.startDate,
          priceCents: agreedPriceCents(request),
          currency: q?.currency,
          club: member,
          trial: chatTrial ? { date: chatTrial.date, cents: chatTrial.cents, continued: chatTrial.status === 'continued' } : undefined,
        })}
        confirmLabel="Annuler la mission"
        destructive
        onConfirm={async () => {
          const r = await cancelMissionAny(request.id);
          setConfirmError(r.ok ? undefined : r.error);
        }}
      />
    </Screen>
  );
}

/** What cancelling means for the viewer (mirrors the server's refund rules). */
function cancelMissionMessage(a: {
  viewer: OfferParty;
  paid: boolean;
  startDate: string;
  priceCents?: number;
  currency?: Parameters<typeof formatMoney>[1];
  club?: boolean;
  trial?: { date: string; cents: number; continued: boolean };
}): string {
  if (a.viewer === 'sitter') return 'Le propriétaire sera remboursé intégralement, frais de service compris.';
  if (!a.paid) return 'Aucun paiement n’a été effectué. Le Pet Sitter sera prévenu.';
  if (a.trial && !a.trial.continued && a.priceCents !== undefined && a.currency) {
    const r = trialCancellation({
      priceCents: a.priceCents,
      trialCents: a.trial.cents,
      continued: false,
      hoursBeforeStart: (new Date(`${a.startDate}T00:00:00`).getTime() - Date.now()) / 3_600_000,
      hoursBeforeTrial: (new Date(`${a.trial.date}T00:00:00`).getTime() - Date.now()) / 3_600_000,
      ownerClub: a.club,
    });
    return r.retainedCents > 0
      ? `Nuit d’essai : vous serez remboursé de ${formatMoney(r.refundCents, a.currency)} (100 % du prix de la garde). La nuit d’essai reste due au Pet Sitter.`
      : `Nuit d’essai : vous serez remboursé de ${formatMoney(r.refundCents, a.currency)} (100 % du prix de la garde).`;
  }
  const hours = (new Date(`${a.startDate}T00:00:00`).getTime() - Date.now()) / 3_600_000;
  // Owner Club: 100 % up to 24 h before, then 25 % (founder's decision, 09/12/2026); the fee is never refunded.
  const rate = cancellationRefundRate(hours, a.club);
  if (rate === 0) return 'Moins de 24 h avant le début : le prix du service n’est pas remboursé. Les frais de service 4PetsGo ne sont pas remboursés.';
  const amount = a.priceCents !== undefined && a.currency ? formatMoney(Math.round(a.priceCents * rate), a.currency) : '';
  return `Vous serez remboursé de ${Math.round(rate * 100)} % du prix du service (${amount}). Les frais de service 4PetsGo ne sont pas remboursés.`;
}

const styles = themedStyles(() => ({
  idRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  ownerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  clubOffer: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.accentSoft },
  flex: { flex: 1 },
  gap: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  pets: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
}));

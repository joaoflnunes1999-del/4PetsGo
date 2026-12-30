import { CareStatusCard } from '@/components/care/CareStatusCard';
import { careSigned } from '@/features/care/careSheet';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PetAvatar } from '@/components/pets/PetAvatar';
import { SitterAvatar } from '@/components/sitters/SitterAvatar';
import { Button, Card, Chip, EmptyState, Icon, Input, Screen, SendButton, Stepper, Text } from '@/components/ui';
import { floorFor, sitterListedPrice, travelFee } from '@/features/booking/requestPricing';
import { SERVICE_LABELS, currencyFor, formatMoney, parseMoneyInput } from '@/features/pricing/pricing';
import { getCity } from '@/features/sitters/cities';
import { busyDays, datesCovered, isAvailableOn } from '@/features/sitters/ranking';
import { DateField } from '@/components/calendar/DateField';
import { TrialNightPicker, trialPriceOf, type TrialDraft } from '@/components/booking/TrialNightPicker';
import { isValidTrialDate, trialDays } from '@/features/booking/trialNight';
import { toIsoDay } from '@/lib/dates';
import { ExtrasPicker, extraPriceOf, type ExtrasDraft } from '@/components/extras/ExtrasPicker';
import { EXTRA_KEYS, extraInfo, extrasForSitter, extrasTotal, type ExtraPrices, type RequestExtra } from '@/features/extras/extras';
import { isProActive } from '@/features/pro/pro';
import { findSitter, useAppStore } from '@/store/useAppStore';
import { refreshSitters } from '@/store/accountSync';
import { dropDrafts, useDraft } from '@/store/drafts';
import { sendRequestAny } from '@/store/requests';
import { useSearchStore } from '@/store/useSearchStore';
import { spacing } from '@/theme';

export default function NewRequest() {
  // Fresh agendas of the chosen sitters (holidays and missions set since the search was opened).
  useEffect(() => {
    void refreshSitters();
  }, []);
  const owner = useAppStore((s) => s.owner);
  const allPets = useAppStore((s) => s.pets);
  const mySitter = useAppStore((s) => s.mySitter);
  const { service, petIds, startDate, days, selectedSitterIds, clearSelection, editRequest } = useSearchStore();
  // The proposed price and the note are kept on the device until the request leaves (UX review, rule 12).
  const [proposal, setProposal] = useDraft('request:new:proposal', '');
  const [note, setNote] = useDraft('request:new:note', '');
  const [error, setError] = useState<string>();
  const sentId = useRef<string | undefined>(undefined);
  const [extrasDraft, setExtrasDraft] = useState<ExtrasDraft>({});
  const [trialDraft, setTrialDraft] = useState<TrialDraft>({ on: false, price: '' });
  const [today] = useState(() => toIsoDay(new Date()));

  // Opened straight from a sitter's profile (home screen), no pet is chosen yet: default to the first eligible one.
  const eligiblePets = allPets.filter((p) => service !== 'dogWalking' || p.species === 'dog');
  const chosenPetIds = petIds.filter((id) => eligiblePets.some((p) => p.id === id));
  const effectivePetIds = chosenPetIds.length ? chosenPetIds : eligiblePets.slice(0, 1).map((p) => p.id);
  const pets = allPets.filter((p) => effectivePetIds.includes(p.id));
  const unsigned = pets.filter((p) => !careSigned(p));
  const togglePet = (id: string) => {
    const next = effectivePetIds.includes(id) ? effectivePetIds.filter((x) => x !== id) : [...effectivePetIds, id];
    if (next.length) editRequest({ petIds: next });
  };
  const chosen = selectedSitterIds.map((id) => findSitter(id, mySitter)).filter((s) => !!s);
  // The owner can still change the dates here; only sitters free on the new dates receive the request.
  const dates = datesCovered(startDate, service === 'dogWalking' ? 1 : days);
  // The job (agenda Pro: several visits or walks a day up to the sitter's capacity; a stay needs free days).
  const job = { service, units: service === 'dogWalking' ? days : 1 };
  const sitters = chosen.filter((s) => isAvailableOn(s, dates, job));
  const busy = chosen.filter((s) => !isAvailableOn(s, dates, job));
  // Days no chosen Pet Sitter can take (one sitter: exactly their agenda).
  const blockedDays = new Set(chosen.length ? [...busyDays(chosen[0], job)].filter((d) => chosen.every((s) => busyDays(s, job).has(d))) : []);
  // Holidays among them (island icon in the calendar, founder's request 02/12/2026).
  const holidayDays = new Set([...blockedDays].filter((d) => chosen.some((s) => s.unavailableDates.includes(d))));
  const onHoliday = (s: (typeof chosen)[number]) => dates.some((d) => s.unavailableDates.includes(d));
  if (!owner || chosen.length === 0) {
    return (
      <Screen back>
        <EmptyState icon="users" title="Aucun Pet Sitter sélectionné" body="Retournez à la recherche pour choisir un ou plusieurs profils.">
          <Button label="Rechercher" onPress={() => router.replace('/search')} />
        </EmptyState>
      </Screen>
    );
  }
  if (pets.length === 0) {
    return (
      <Screen back>
        <EmptyState
          icon="paw"
          title={service === 'dogWalking' ? 'Aucun chien enregistré' : 'Aucun animal enregistré'}
          body="Créez d’abord le profil de votre animal pour envoyer une demande.">
          <Button label="Ajouter un animal" onPress={() => router.push('/pet/new')} />
        </EmptyState>
      </Screen>
    );
  }

  const city = getCity(owner.cityId);
  const country = city.country;
  const currency = currencyFor(country);
  const floor = floorFor({ service, country, pets, days });
  const proposalCents = proposal ? parseMoneyInput(proposal) : undefined;
  const proposalError =
    proposalCents === undefined
      ? undefined
      : Number.isNaN(proposalCents) || proposalCents <= 0
        ? 'Montant invalide'
        : proposalCents < floor
          ? `Prix minimum : ${formatMoney(floor, currency)}`
          : undefined;

  // « Ma vitrine » extras offered by the chosen Pet Sitters (Pro only), with the Owner's price for each.
  const offersOf = (s: (typeof sitters)[number]) => (isProActive(s.proUntil) ? (s.extras ?? []) : []);
  const offered = EXTRA_KEYS.filter((k) => sitters.some((s) => offersOf(s).includes(k)));
  const offeredBy = sitters.length > 1 ? Object.fromEntries(offered.map((k) => [k, sitters.filter((s) => offersOf(s).includes(k)).map((s) => s.firstName).join(', ')])) : undefined;
  const asked: RequestExtra[] = offered.filter((k) => extrasDraft[k]?.on).map((k) => ({ key: k, qty: extraInfo(k).kind === 'unit' ? extrasDraft[k]!.qty : 1 }));
  const extraPrices: ExtraPrices = Object.fromEntries(asked.map((e) => [e.key, extraPriceOf(extrasDraft[e.key], currency).cents]).filter(([, c]) => c !== undefined));
  const extrasError = asked.some((e) => extraPriceOf(extrasDraft[e.key], currency).error);
  const extrasBySitter = Object.fromEntries(sitters.map((s) => [s.id, extrasForSitter(asked, { extras: s.extras, pro: isProActive(s.proUntil) })]));

  // « Nuit d'essai » (boarding): a night 2 to 14 days before, free for every Pet Sitter contacted.
  const trialChoices = service === 'boarding' ? trialDays(startDate, today).filter((d) => sitters.every((s) => !busyDays(s, { service: 'boarding', units: 1 }).has(d))) : [];
  const trialOn = trialDraft.on && service === 'boarding';
  const trialPrice = trialPriceOf(trialDraft);
  const trialDate = trialOn && trialDraft.date && trialChoices.includes(trialDraft.date) && isValidTrialDate(service, startDate, trialDraft.date, today) ? trialDraft.date : undefined;
  const trialError = trialOn && (!trialDate || !!trialPrice.error);

  const send = async () => {
    const initialPrices: Record<string, number> = {};
    for (const s of sitters) {
      initialPrices[s.id] = proposalCents ?? sitterListedPrice({ sitter: s, service, country, pets, days }) ?? floor;
    }
    setError(undefined);
    // Signed in: the request goes to the server and reaches the Pet Sitters at once; demo: on this device.
    const res = await sendRequestAny({ petIds: pets.map((p) => p.id), service, startDate, days, initialPrices, floorCents: floor, proposedCents: proposalCents, note: note.trim() || undefined,
      ...(asked.length ? { extras: asked, extraPrices, extrasBySitter } : {}),
      ...(trialOn && trialDate ? { trialDate, trialCents: trialPrice.cents ?? 0 } : {}) });
    if (!res.ok) {
      setError(res.error);
      return { ok: false };
    }
    sentId.current = res.id;
    return { ok: true };
  };
  const leave = () => {
    if (!sentId.current) return;
    clearSelection();
    router.dismissAll();
    dropDrafts('request:new:');
    router.replace({ pathname: '/request/[id]', params: { id: sentId.current } });
  };

  return (
    <Screen
      back
      title="Votre demande"
      footer={
        <>
          {error ? (
            <Text variant="caption" color="danger" align="center">
              {error}
            </Text>
          ) : null}
          <SendButton
            label={`Envoyer à ${sitters.length} Pet Sitter${sitters.length > 1 ? 's' : ''}`}
            onSend={send}
            onDone={leave}
            disabled={!!proposalError || extrasError || trialError || sitters.length === 0 || unsigned.length > 0}
            testID="request-send"
          />
        </>
      }>
      <Card style={styles.gap}>
        <View style={styles.row}>
          <Icon name="briefcase" size={18} color="primary" />
          <Text variant="bodyStrong">{SERVICE_LABELS[service]}</Text>
        </View>
        {/* Calendar in step with the chosen Pet Sitter's agenda: their holidays and missions cannot be picked. */}
        <DateField
          startDate={startDate}
          days={days}
          single={service === 'dogWalking'}
          blocked={blockedDays}
          holidays={holidayDays}
          onChange={(d, n) => editRequest(service === 'dogWalking' ? { startDate: d } : { startDate: d, days: n })}
          testID="request-date-field"
        />
        {service === 'dogWalking' ? (
          <Stepper label="Nombre de promenades" value={days} onChange={(v) => editRequest({ days: v })} min={1} max={30} />
        ) : null}
        {eligiblePets.length > 1 ? (
          <>
            <Text variant="label" color="textMuted">
              Pour
            </Text>
            <View style={styles.pets}>
              {eligiblePets.map((p) => (
                <Chip key={p.id} label={p.name} selected={effectivePetIds.includes(p.id)} onPress={() => togglePet(p.id)} testID={`request-pet-${p.id}`} />
              ))}
            </View>
          </>
        ) : (
          <View style={styles.pets}>
            {pets.map((p) => (
              <View key={p.id} style={styles.row}>
                <PetAvatar pet={p} size={36} />
                <Text variant="callout">{p.name}</Text>
              </View>
            ))}
          </View>
        )}
      </Card>

      {/* Care sheet (09/12/2026): no request for a pet whose sheet is not signed. */}
      {unsigned.map((p) => (
        <CareStatusCard key={p.id} pet={p} />
      ))}

      <Text variant="title">Pet Sitters contactés</Text>
      {busy.map((s) => (
        <View key={s.id} style={[styles.sitterRow, styles.busy]} testID={`request-busy-${s.id}`}>
          <SitterAvatar sitter={s} size={40} />
          <View style={styles.flex}>
            <Text variant="bodyStrong">{s.firstName}</Text>
            {onHoliday(s) ? (
              <View style={styles.row}>
                <Icon name="island" size={16} color="danger" />
                <Text variant="caption" color="danger" style={styles.flex}>
                  En vacances à ces dates : ne recevra pas la demande.
                </Text>
              </View>
            ) : (
              <Text variant="caption" color="danger">
                Indisponible à ces dates : ne recevra pas la demande.
              </Text>
            )}
          </View>
        </View>
      ))}
      {sitters.map((s) => {
        const listed = sitterListedPrice({ sitter: s, service, country, pets, days }) ?? floor;
        const km = travelFee({ service, country, origin: owner.location ?? city, sitter: s, days });
        return (
          <View key={s.id} style={styles.sitterRow}>
            <SitterAvatar sitter={s} size={40} />
            <Text variant="bodyStrong" style={styles.flex}>
              {s.firstName}
            </Text>
            <View style={styles.right}>
              <Text variant="number">
                {formatMoney((proposalCents && !proposalError ? proposalCents : listed) + (extrasTotal(extrasBySitter[s.id], extraPrices) ?? 0) + (trialOn ? (trialPrice.cents ?? 0) : 0), currency)}
              </Text>
              {trialOn ? (
                <Text variant="caption" color="textMuted">
                  nuit d’essai comprise
                </Text>
              ) : null}
              {extrasBySitter[s.id]?.length ? (
                <Text variant="caption" color="textMuted">
                  extras compris
                </Text>
              ) : null}
              {km ? (
                <Text variant="caption" color="textMuted">
                  + {formatMoney(km, currency)} de déplacement
                </Text>
              ) : null}
            </View>
          </View>
        );
      })}

      <Card tone="muted" style={styles.gap}>
        <Text variant="bodyStrong">Proposer votre prix (facultatif)</Text>
        <Text variant="callout" testID="request-floor">
          Prix minimum : {formatMoney(floor, currency)}
        </Text>
        <Input
          value={proposal}
          onChangeText={setProposal}
          keyboardType="decimal-pad"
          placeholder={formatMoney(floor, currency)}
          suffix={currency === 'EUR' ? '€' : 'CHF'}
          error={proposalError}
          testID="request-proposal"
        />
      </Card>

      {service === 'boarding' && trialChoices.length ? (
        <TrialNightPicker draft={trialDraft} onChange={setTrialDraft} days={trialChoices} currency={currency} />
      ) : null}

      {offered.length ? <ExtrasPicker offered={offered} draft={extrasDraft} onChange={setExtrasDraft} currency={currency} offeredBy={offeredBy} /> : null}

      <Input
        label="Message (facultatif)"
        value={note}
        onChangeText={setNote}
        multiline
        maxLength={400}
        placeholder="Présentez votre animal et vos attentes en quelques mots"
      />
      <Text variant="caption" color="textMuted">
        Dès qu’un Pet Sitter et vous êtes d’accord, la mission est confirmée et les autres propositions sont clôturées ; votre paiement la verrouille.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  gap: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  pets: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginTop: spacing.xs },
  sitterRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
  busy: { opacity: 0.6 },
  right: { alignItems: 'flex-end' },
});

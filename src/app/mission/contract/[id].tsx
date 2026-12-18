import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Chip, EmptyState, Icon, type IconName, Input, Screen, SkeletonLines, Tappable, Text } from '@/components/ui';
import {
  EQUIPMENT_SUGGESTIONS,
  HANDOVER_WINDOWS,
  MAX_EQUIPMENT,
  cleanEquipment,
  contractHtml,
  handoverLabel,
  pledges,
  withoutContacts,
  type ContractDoc,
  type ContractDraft,
  type Insurance,
} from '@/features/contract/contract';
import { agreedOffer } from '@/features/booking/negotiation';
import { quoteFor } from '@/features/booking/requestPricing';
import { isClubActive } from '@/features/club/club';
import { levelFor } from '@/features/levels/levels';
import { getBreed } from '@/features/pets/breeds';
import { SERVICE_LABELS, formatMoney } from '@/features/pricing/pricing';
import { getCity, sitterPlaceName } from '@/features/sitters/cities';
import { currentLanguage, tr } from '@/i18n';
import { saveContractPdf } from '@/lib/contractPdf';
import { formatDay, toIsoDay } from '@/lib/dates';
import { fetchContractPets, type ContractPet } from '@/lib/remote';
import { findSitter, useAppStore } from '@/store/useAppStore';
import { colors, gradients, radius, spacing, themedStyles } from '@/theme';

/**
 * Contrat de garde 4PetsGo (founder's decisions of 04/12/2026), for the Owner of a paid mission: a contract
 * pre-filled with both members' details and the mission (never a phone number or an e-mail), ready to print in two
 * copies, one for each member, to sign on paper. The Owner may fill the rest in the app first (hand-over time,
 * items, instructions, insurance, the Pet Sitter's address); what stays empty prints as lines to fill by hand.
 */
export default function ContractScreen() {
  const { id, print: printNow } = useLocalSearchParams<{ id: string; print?: string }>();
  const request = useAppStore((s) => s.requests.find((r) => r.id === id));
  const chat = useAppStore((s) => s.chats[id]);
  const owner = useAppStore((s) => s.owner);
  const mySitter = useAppStore((s) => s.mySitter);
  const localPets = useAppStore((s) => s.pets);
  const saved = useAppStore((s) => s.contractDrafts?.[id]);
  const [remotePets, setRemotePets] = useState<ContractPet[]>();
  const [draft, setDraft] = useState<ContractDraft>(() => saved ?? { equipment: [] });
  const [item, setItem] = useState('');
  const [printing, setPrinting] = useState(false);
  const [printError, setPrintError] = useState(false);

  const petIds = useMemo(() => request?.petSummaries?.map((p) => p.id) ?? request?.petIds ?? [], [request]);
  useEffect(() => {
    if (!request?.remote) return;
    let live = true;
    fetchContractPets(petIds)
      .then((p) => live && setRemotePets(p))
      .catch(() => live && setRemotePets([]));
    return () => {
      live = false;
    };
  }, [request?.remote, petIds]);
  // What the Owner fills is kept on this device (printing again later gives the same contract).
  useEffect(() => {
    const t = setTimeout(() => useAppStore.getState().setContractDraft(id, draft), 400);
    return () => clearTimeout(t);
  }, [id, draft]);

  const sitter = request?.lockedSitterId ? findSitter(request.lockedSitterId, mySitter) : undefined;
  if (!request || !chat || !sitter || !owner) {
    return (
      <Screen back title="Contrat de garde">
        <EmptyState icon="file-text" title="Contrat indisponible" body="Le contrat est disponible pour le propriétaire une fois la mission payée." />
      </Screen>
    );
  }

  const lang = currentLanguage();
  const t = (fr: string) => tr(fr, lang);
  const pets: ContractPet[] = request.remote
    ? (remotePets ?? [])
    : localPets
        .filter((p) => request.petIds.includes(p.id))
        .map((p) => ({ id: p.id, name: p.name, species: p.species, breedId: p.breedId, weightKg: p.weightKg, sex: p.sex, routine: p.routine, microchip: p.care.microchip, specialCare: p.care.specialCare }));
  const end = new Date(`${request.startDate}T12:00:00`);
  end.setDate(end.getDate() + (request.service === 'dogWalking' ? 0 : request.days - 1));
  const agreed = agreedOffer(request);
  const q = agreed ? quoteFor({ request, sitter, priceCents: agreed.priceCents, origin: owner.location ?? getCity(owner.cityId), ownerClub: isClubActive(owner) }) : undefined;
  const m = (c: number) => formatMoney(c, request.currency);
  const home = sitter.home;
  const homeLine =
    request.service === 'boarding' && home
      ? [t(home.housing === 'house' ? 'Maison' : 'Appartement'), `${home.surfaceM2} m²`, t(home.garden === 'none' ? (home.balcony ? 'balcon' : 'sans jardin') : home.garden === 'fenced' ? 'jardin clos' : 'jardin')].join(' · ')
      : undefined;
  // Instructions from the pets' routine and care sheet, then the Owner's own, without any contact details.
  const routine = pets.flatMap((p) =>
    [p.routine.walks, p.routine.feeding, p.routine.other, p.specialCare]
      .filter((x): x is string => !!x?.trim())
      .map((x) => withoutContacts(pets.length > 1 ? `${p.name} : ${x}` : x)),
  );
  const own = withoutContacts(draft.instructions ?? '');
  const ownerAddress = owner.location && owner.location.label !== 'Ma position' ? owner.location.label : undefined;
  const levelLine = `${t('Niveau')} ${levelFor(sitter.pawPoints).name}`;
  const doc: ContractDoc = {
    missionId: request.id,
    createdOn: formatDay(toIsoDay(new Date(chat.confirmedAt))),
    owner: { name: `${owner.firstName} · @${owner.handle}`, address: ownerAddress },
    sitter: { name: `${sitter.firstName} · @${sitter.handle}`, place: sitterPlaceName(sitter), level: levelLine, home: homeLine, address: draft.sitterAddress?.trim() || undefined },
    pets: pets.map((p) => ({
      name: p.name,
      // Each part translated on its own: the joined line is shown as is.
      details: [t(getBreed(p.breedId).name), p.sex === 'male' ? t('mâle') : p.sex === 'female' ? t('femelle') : '', p.weightKg ? `${p.weightKg} kg` : ''].filter(Boolean).join(' · '),
      id: p.microchip,
    })),
    start: formatDay(request.startDate),
    end: formatDay(toIsoDay(end)),
    service: SERVICE_LABELS[request.service],
    handover: handoverLabel(draft.handoverWindow),
    pledges: pledges(request.service),
    instructions: [...routine, ...(own ? [own] : [])],
    equipment: cleanEquipment(draft.equipment),
    price: q
      ? [
          { label: 'Prix de la garde', amount: m(q.servicePriceCents + q.kmFeeCents) },
          { label: 'Frais de service 4PetsGo', amount: m(q.ownerFeeCents) },
          { label: 'Total payé', amount: m(q.ownerTotalCents) },
        ]
      : [],
    insurance: { owner: draft.ownerInsurance?.insurer.trim() ? draft.ownerInsurance : undefined, sitter: draft.sitterInsurance?.insurer.trim() ? draft.sitterInsurance : undefined },
  };

  const set = (patch: Partial<ContractDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const addItem = (name: string) => {
    const n = name.trim();
    if (!n || draft.equipment.length >= MAX_EQUIPMENT) return;
    const i = draft.equipment.findIndex((e) => e.name.toLowerCase() === n.toLowerCase());
    set({ equipment: i >= 0 ? draft.equipment.map((e, k) => (k === i ? { ...e, qty: Math.min(99, e.qty + 1) } : e)) : [...draft.equipment, { name: n, qty: 1 }] });
    setItem('');
  };
  const setQty = (i: number, delta: number) =>
    set({ equipment: draft.equipment.map((e, k) => (k === i ? { ...e, qty: Math.min(99, e.qty + delta) } : e)).filter((e) => e.qty > 0) });
  const setInsurance = (who: 'ownerInsurance' | 'sitterInsurance', patch: Partial<Insurance>) => {
    const next = { insurer: '', ...draft[who], ...patch };
    set({ [who]: next.insurer || next.policy ? next : undefined });
  };
  const print = async () => {
    setPrinting(true);
    setPrintError(false);
    const ok = await saveContractPdf(contractHtml(doc, t), `${t('Contrat de garde')} ${request.id}.pdf`);
    setPrinting(false);
    setPrintError(!ok);
  };

  return (
    <Screen back title="Contrat de garde" wide footer={<Button label="Imprimer · 2 exemplaires" icon="printer" loading={printing} onPress={print} testID="contract-print" />}>
      {/* « Imprimer tel quel » from the chat: the print dialog opens once the animals are loaded. */}
      <AutoPrint go={printNow === '1' && (!request.remote || !!remotePets)} onPrint={print} />
      <View style={styles.hero}>
        <LinearGradient colors={gradients.action} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <View style={styles.heroIcon}>
          <Icon name="file-text" size={22} color="accentStrong" />
        </View>
        <View style={styles.flex}>
          <Text variant="title" color="cream">
            Votre contrat de garde, prêt à imprimer
          </Text>
          <Text variant="caption" color="creamSoft">
            Déjà rempli avec la mission et vos deux profils, sans numéro de téléphone ni e-mail. Deux exemplaires : un pour vous, un pour le Pet Sitter, à signer à la remise.
          </Text>
        </View>
      </View>
      {printError ? (
        <Text variant="callout" color="danger">
          Le PDF n’a pas pu être préparé. Réessayez.
        </Text>
      ) : null}

      <Section icon="users" title="Les deux membres">
        <Row label="Propriétaire" value={doc.owner.name} raw />
        <Row label="Votre adresse" value={ownerAddress ?? 'À écrire à la main'} raw={!!ownerAddress} />
        <Row label="Pet Sitter" value={`${doc.sitter.name} · ${levelLine}`} raw />
        <Row label="Ville" value={doc.sitter.place ?? '—'} raw />
        {homeLine ? <Row label="Logement" value={homeLine} raw /> : null}
        <Input
          label="Adresse du Pet Sitter (facultative)"
          value={draft.sitterAddress ?? ''}
          onChangeText={(v) => set({ sitterAddress: v.slice(0, 120) })}
          placeholder="Sinon, une ligne à remplir à la main"
          maxLength={120}
          testID="contract-sitter-address"
        />
      </Section>

      <Section icon="heart" title="Les animaux confiés">
        {request.remote && !remotePets ? (
          <SkeletonLines lines={2} testID="contract-pets-loading" />
        ) : (
          doc.pets.map((p) => (
            <View key={p.name} style={styles.pet} testID="contract-pet">
              <Text variant="bodyStrong" raw>
                {p.name}
              </Text>
              <Text variant="caption" color="textMuted" raw>
                {p.details}
              </Text>
              <Text variant="caption" color={p.id ? 'textMuted' : 'warning'}>
                {p.id ? `N° d’identification : ${p.id}` : 'N° d’identification : ajoutez-le dans la fiche de soins, sinon à écrire à la main'}
              </Text>
            </View>
          ))
        )}
      </Section>

      <Section icon="calendar" title="Dates et remise">
        <Row label="Début" value={doc.start} />
        <Row label="Fin" value={doc.end} />
        <Row label="Service" value={doc.service} />
        <Text variant="bodyStrong">Heure de remise</Text>
        <View style={styles.chips}>
          {HANDOVER_WINDOWS.map((w) => (
            <Chip
              key={w}
              label={handoverLabel(w)!}
              selected={draft.handoverWindow === w}
              onPress={() => set({ handoverWindow: draft.handoverWindow === w ? undefined : w })}
              testID={`contract-window-${w}`}
            />
          ))}
        </View>
      </Section>

      <Section icon="clipboard" title="Consignes du propriétaire">
        {routine.length ? (
          routine.map((s) => (
            <Text key={s} variant="callout" raw>
              {`• ${s}`}
            </Text>
          ))
        ) : (
          <Text variant="caption" color="textMuted">
            Rien dans la routine ou la fiche de soins de vos animaux pour l’instant.
          </Text>
        )}
        <Input
          label="Autres consignes (facultatif)"
          value={draft.instructions ?? ''}
          onChangeText={(v) => set({ instructions: v.slice(0, 600) })}
          multiline
          maxLength={600}
          placeholder="Ex. Ne pas le mouiller par forte chaleur."
          testID="contract-instructions"
        />
      </Section>

      <Section icon="package" title="Matériel confié">
        <View style={styles.chips}>
          {EQUIPMENT_SUGGESTIONS.map((s) => (
            <Chip key={s} label={s} icon="plus" onPress={() => addItem(s)} testID={`contract-add-${s}`} />
          ))}
        </View>
        <View style={styles.addRow}>
          <View style={styles.flex}>
            <Input value={item} onChangeText={setItem} placeholder="Autre objet" maxLength={60} onSubmitEditing={() => addItem(item)} testID="contract-item-input" />
          </View>
          <Button label="Ajouter" size="sm" variant="secondary" onPress={() => addItem(item)} disabled={!item.trim()} testID="contract-item-add" />
        </View>
        {draft.equipment.map((e, i) => (
          <View key={`${e.name}-${i}`} style={styles.itemRow} testID={`contract-item-${i}`}>
            <Text variant="callout" style={styles.flex} raw>
              {e.name}
            </Text>
            <Tappable accessibilityRole="button" accessibilityLabel="Moins" onPress={() => setQty(i, -1)} style={styles.qtyBtn}>
              <Icon name="minus" size={16} />
            </Tappable>
            <Text variant="bodyStrong">{String(e.qty)}</Text>
            <Tappable accessibilityRole="button" accessibilityLabel="Plus" onPress={() => setQty(i, 1)} style={styles.qtyBtn}>
              <Icon name="plus" size={16} />
            </Tappable>
          </View>
        ))}
        <Text variant="caption" color="textMuted">
          Le tableau imprimé garde des lignes vides et une case « Rendu » à cocher au retour.
        </Text>
      </Section>

      <Section icon="shield" title="Assurance responsabilité civile (facultative)">
        <View style={styles.two}>
          <View style={styles.flex}>
            <Input label="Votre assureur" value={draft.ownerInsurance?.insurer ?? ''} onChangeText={(v) => setInsurance('ownerInsurance', { insurer: v })} maxLength={60} testID="contract-owner-insurer" />
          </View>
          <View style={styles.flex}>
            <Input label="N° de contrat" value={draft.ownerInsurance?.policy ?? ''} onChangeText={(v) => setInsurance('ownerInsurance', { policy: v })} maxLength={40} />
          </View>
        </View>
        <View style={styles.two}>
          <View style={styles.flex}>
            <Input label="Assureur du Pet Sitter" value={draft.sitterInsurance?.insurer ?? ''} onChangeText={(v) => setInsurance('sitterInsurance', { insurer: v })} maxLength={60} />
          </View>
          <View style={styles.flex}>
            <Input label="N° de contrat" value={draft.sitterInsurance?.policy ?? ''} onChangeText={(v) => setInsurance('sitterInsurance', { policy: v })} maxLength={40} />
          </View>
        </View>
        <Text variant="caption" color="textMuted">
          Laissées vides, des lignes à remplir à la main.
        </Text>
      </Section>

      <Section icon="credit-card" title="Prix et paiement">
        {doc.price.map((p) => (
          <Row key={p.label} label={p.label} value={p.amount} raw />
        ))}
        <Text variant="caption" color="textMuted">
          Payé par l’intermédiaire de 4PetsGo. Aucun paiement en dehors de l’app.
        </Text>
      </Section>
    </Screen>
  );
}

function AutoPrint({ go, onPrint }: { go: boolean; onPrint: () => void }) {
  const done = useRef(false);
  useEffect(() => {
    if (!go || done.current) return;
    done.current = true;
    setTimeout(onPrint, 300);
  }, [go, onPrint]);
  return null;
}

function Section({ icon, title, children }: { icon: IconName; title: string; children: React.ReactNode }) {
  return (
    <Card style={styles.section}>
      <View style={styles.sectionHead}>
        <Icon name={icon} size={18} color="primary" />
        <Text variant="title">{title}</Text>
      </View>
      {children}
    </Card>
  );
}

function Row({ label, value, raw }: { label: string; value: string; raw?: boolean }) {
  return (
    <View style={styles.itemRow}>
      <Text variant="callout" color="textMuted" style={styles.rowLabel}>
        {label}
      </Text>
      <Text variant="callout" style={styles.flex} raw={raw}>
        {value}
      </Text>
    </View>
  );
}

const styles = themedStyles(() => ({
  flex: { flex: 1 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg, overflow: 'hidden' },
  heroIcon: { width: 44, height: 44, borderRadius: radius.pill, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  section: { gap: spacing.sm },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  pet: { backgroundColor: colors.brandSurface, borderRadius: radius.md, padding: spacing.md, gap: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xxs },
  rowLabel: { width: 120 },
  qtyBtn: { width: 32, height: 32, borderRadius: radius.pill, backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' },
  two: { flexDirection: 'row', gap: spacing.sm },
}));

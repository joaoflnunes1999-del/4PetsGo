import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChatBubble, SystemChip } from '@/components/chat/ChatBubble';
import { ChatInputBar } from '@/components/chat/ChatInputBar';
import { CareAlertCard, CareSheet } from '@/components/chat/CareSheet';
import { EmergencySheet } from '@/components/chat/EmergencySheet';
import { AddToCalendar } from '@/components/calendar/AddToCalendar';
import { ContractCard } from '@/components/chat/ContractCard';
import { MissionCodes } from '@/components/chat/MissionCodes';
import { MissionProgressCard } from '@/components/chat/MissionProgressCard';
import { PhotoReminderBanner } from '@/components/chat/PhotoReminderBanner';
import { WalkUpdateCard, WalkUpdateForm, WalkUpdatePrompt } from '@/components/chat/WalkUpdateCard';
import { walkMinutes, walkProgress } from '@/features/chat/walkUpdates';
import { ReviewCard, ReviewForm, TipCard, TipForm, type TipOffer } from '@/components/chat/ReviewCard';
import { payTip, paymentsEnabled, tipSettings } from '@/lib/payments';
import { tipOpen, type TipSettingsByCurrency } from '@/features/tips/tips';
import { OwnerAvatar } from '@/components/owners/OwnerAvatar';
import { FirstNightCard, FirstNightForm } from '@/components/chat/FirstNightCard';
import { SitterAvatar } from '@/components/sitters/SitterAvatar';
import { Button, ConfirmSheet, ElasticScrollView, EmptyState, Icon, Screen, Sheet, Text, Tappable } from '@/components/ui';
import { TrialNightCard, TrialReportForm } from '@/components/chat/TrialNightCard';
import { commissionRateFor, sitterNetCents } from '@/features/pricing/sitterShare';
import { useNow } from '@/lib/useNow';
import { usesHandoverCodes } from '@/features/booking/missionFlow';
import { dayLabel } from '@/features/chat/format';
import { tickState, type ChatParty } from '@/features/chat/types';
import { formatRange, toIsoDay } from '@/lib/dates';
import { findSitter, useAppStore } from '@/store/useAppStore';
import { colors, layout, radius, spacing, themedStyles } from '@/theme';
import { DEMO_MODE } from '@/config/demo';
import { dropDrafts } from '@/store/drafts';
import {
  answerFirstNightAny,
  cancelMissionAny,
  continueAfterTrialAny,
  sendTrialReportAny,
  sendWalkUpdateAny,
  confirmMissionEndAny,
  enterDropoffAny,
  enterPickupAny,
  generatePickupAny,
  markReadAny,
  requestMissionEndAny,
  sendFileAny,
  sendMessageAny,
  startMissionAny,
  submitReviewAny,
  likeReportAny,
} from '@/store/missions';

const ALLOWED_FILES = [
  'application/pdf',
  'image/*',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
];

/** Mission chat (WhatsApp-like). Messages are append-only: no edit, no delete. */
export default function MissionChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const request = useAppStore((s) => s.requests.find((r) => r.id === id));
  const chat = useAppStore((s) => s.chats[id]);
  const pets = useAppStore((s) => s.pets);
  const role = useAppStore((s) => s.role);
  const mySitter = useAppStore((s) => s.mySitter);
  const [codesOpen, setCodesOpen] = useState(false);
  const [careOpen, setCareOpen] = useState(false);
  const [emergencyOpen, setEmergencyOpen] = useState(false);
  const [fnuOpen, setFnuOpen] = useState(false);
  const [walkOpen, setWalkOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [trialReportOpen, setTrialReportOpen] = useState(false);
  const [tipOpenSheet, setTipOpenSheet] = useState(false);
  /** Tip limits and fees of the server, loaded once the Owner's mission is over (Stripe on only). */
  const [tipCfg, setTipCfg] = useState<TipSettingsByCurrency>();
  const [trialCancelOpen, setTrialCancelOpen] = useState(false);
  const nowMs = useNow();
  // An action refused by the server (network, rate limit, wrong step): said in the chat, never silent.
  const [notice, setNotice] = useState<string>();
  /** Dev-only: look at the same chat as the owner or as the sitter. */
  const [viewAs, setViewAs] = useState<ChatParty>();
  const owner = useAppStore((s) => s.owner);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const count = chat?.messages.length ?? 0;
  const fnuStatus = chat?.firstNight.status;

  useEffect(() => {
    const t = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 50);
    return () => clearTimeout(t);
  }, [count, fnuStatus, chat?.status, chat?.reviews, chat?.walkUpdates?.length]);

  // Open on my screen: the other party's messages are read (their ticks turn blue).
  const viewer: ChatParty = role === 'sitter' ? 'sitter' : 'owner';
  useEffect(() => {
    if (chat?.remote) void markReadAny(id, viewer);
  }, [id, viewer, count, chat?.remote]);

  const ownerSide = (viewAs ?? (role === 'sitter' ? 'sitter' : 'owner')) === 'owner';
  const tipsPossible = ownerSide && !!chat?.remote && chat.status === 'completed' && !chat.tip;
  useEffect(() => {
    if (!tipsPossible || tipCfg) return;
    let alive = true;
    void paymentsEnabled().then(async (on) => {
      const cfg = on ? await tipSettings() : {};
      if (alive) setTipCfg(cfg);
    });
    return () => {
      alive = false;
    };
  }, [tipsPossible, tipCfg]);

  const sitter = request?.lockedSitterId ? findSitter(request.lockedSitterId, mySitter) : undefined;
  if (!request || !chat || !sitter) {
    return (
      <Screen back>
        <EmptyState icon="message-circle" title="Chat indisponible" body="Le chat s’ouvre une fois la mission confirmée." />
      </Screen>
    );
  }

  const me: ChatParty = viewAs ?? (role === 'sitter' ? 'sitter' : 'owner');
  // The Pet Sitter has no Owner profile on their device: the request from the server names the Owner.
  const ownerName = me === 'sitter' && request.ownerName ? `@${request.ownerName}` : (owner?.firstName ?? 'Le propriétaire');
  const endDate = new Date(`${request.startDate}T12:00:00`);
  endDate.setDate(endDate.getDate() + (request.service === 'dogWalking' ? 0 : request.days - 1));
  const isLastDay = new Date().setHours(23, 59, 59, 999) >= endDate.getTime();
  const finishDropoff = async (code: string) => {
    const r = await enterDropoffAny(id, code);
    if (r === 'started') setCodesOpen(false);
    return r;
  };
  const petName =
    pets.filter((p) => request.petIds.includes(p.id)).map((p) => p.name).join(' & ') ||
    (request.petSummaries ?? []).map((p) => p.name).join(' & ') ||
    'votre animal';
  const petNames = pets.filter((p) => request.petIds.includes(p.id)).map((p) => p.name);
  if (!petNames.length) petNames.push(...(request.petSummaries ?? []).map((p) => p.name));
  const report = (r: { ok: boolean; error?: string }) => setNotice(r.ok ? undefined : r.error);
  // The tip (19/12/2026): Owner only, within 14 days of the end, once; asked with the review, else from its card.
  const tipSettingsHere = tipCfg?.[request.currency];
  const tipOffer: TipOffer | undefined =
    tipsPossible && tipSettingsHere && tipOpen({ endedAt: chat.endedAt, tip: chat.tip, now: nowMs })
      ? { currency: request.currency, settings: tipSettingsHere, sitterName: sitter.firstName }
      : undefined;
  const sendTip = async (cents: number) => {
    if (!chat.remote) return;
    const r = await payTip(chat.remote.missionId, id, cents);
    report(r);
    if (r.ok) setTipOpenSheet(false);
  };
  // Visits and walks (founder's decision of 04/12/2026): no codes, the Pet Sitter starts and ends in the chat.
  const withCodes = usesHandoverCodes(request.service);

  const attach = async () => {
    const res = await DocumentPicker.getDocumentAsync({ type: ALLOWED_FILES, copyToCacheDirectory: true, multiple: false });
    if (res.canceled || !res.assets?.length) return;
    const a = res.assets[0];
    if (a.size && a.size > 20 * 1024 * 1024) return;
    report(await sendFileAny(id, me, { name: a.name, mime: a.mimeType ?? 'application/octet-stream', uri: a.uri, size: a.size }));
  };
  const sendPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (res.canceled || !res.assets?.length) return;
    const a = res.assets[0];
    report(await sendFileAny(id, me, { name: a.fileName ?? 'photo.jpg', mime: a.mimeType ?? 'image/jpeg', uri: a.uri, size: a.fileSize, width: a.width, height: a.height }));
  };
  const camera = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    // Refused: say why nothing opened, never a button that does nothing (UX review, rule 13).
    if (!perm.granted) return setNotice('Autorisez l’accès à l’appareil photo dans les Réglages pour envoyer une photo.');
    const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (res.canceled || !res.assets?.length) return;
    const a = res.assets[0];
    report(await sendFileAny(id, me, { name: a.fileName ?? 'photo.jpg', mime: a.mimeType ?? 'image/jpeg', uri: a.uri, size: a.fileSize, width: a.width, height: a.height }));
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.xs }]}>
        <Tappable accessibilityRole="button" accessibilityLabel="Retour" hitSlop={layout.hitSlop} onPress={() => router.back()}>
          <Icon name="chevron-left" size={26} />
        </Tappable>
        {me === 'owner' ? <SitterAvatar sitter={sitter} size={38} /> : owner && !chat.remote ? <OwnerAvatar owner={owner} size={38} /> : null}
        <View style={styles.flex}>
          <Text variant="title" numberOfLines={1}>
            {me === 'owner' ? sitter.firstName : ownerName}
          </Text>
          <Text variant="caption" color="textMuted" numberOfLines={1}>
            {request.id} · {formatRange(request.startDate, request.service === 'dogWalking' ? 1 : request.days)}
          </Text>
        </View>
        {/* The Pet Sitter reads the pets' care sheet while the mission runs (founder's request, 02/12/2026). */}
        {me === 'sitter' && chat.status !== 'completed' ? (
          <Tappable accessibilityRole="button" accessibilityLabel="Fiche de soins" onPress={() => setCareOpen(true)} style={styles.codesBtn} testID="chat-care">
            <Icon name="medical-bag" size={18} color="primary" />
            <Text variant="badge" color="primary">
              Soins
            </Text>
          </Tappable>
        ) : null}
        {chat.status === 'confirmed' || chat.status === 'in_progress' ? (
          <Tappable accessibilityRole="button" accessibilityLabel="Urgence" onPress={() => setEmergencyOpen(true)} style={styles.codesBtn} testID="chat-emergency">
            <Icon name="alert-triangle" size={18} color="danger" />
            <Text variant="badge" color="danger">
              Urgence
            </Text>
          </Tappable>
        ) : null}
        {chat.status === 'confirmed' || chat.status === 'in_progress' ? (
          <AddToCalendar
            compact
            testID="chat-calendar"
            request={request}
            viewer={me}
            otherHandle={me === 'owner' ? sitter.handle : request.ownerName}
            petNames={petNames}
          />
        ) : null}
        {withCodes ? (
          <Tappable accessibilityRole="button" accessibilityLabel="Codes de remise" onPress={() => setCodesOpen(true)} style={styles.codesBtn} testID="chat-codes">
            <Icon name="key" size={18} color="primary" />
            <Text variant="badge" color="primary">
              Codes
            </Text>
          </Tappable>
        ) : null}
      </View>

      {DEMO_MODE ? (
        <View style={styles.viewBar}>
          <Text variant="label" color="info">
            Mode démo · Vue
          </Text>
          {(['owner', 'sitter'] as const).map((v) => (
            <Tappable
              key={v}
              onPress={() => setViewAs(v)}
              style={[styles.viewChip, me === v ? styles.viewChipOn : null]}
              testID={`view-${v}`}
              accessibilityRole="button"
              accessibilityState={{ selected: me === v }}>
              <Text variant="badge" color={me === v ? 'textInverse' : 'info'}>
                {v === 'owner' ? `Owner (${ownerName})` : `Pet Sitter (${sitter.firstName})`}
              </Text>
            </Tappable>
          ))}
          {chat.status === 'in_progress' || (chat.trial && chat.status === 'confirmed') ? (
            <Tappable onPress={() => useAppStore.getState().advanceDemoClock(id, 24)} style={styles.viewChip} testID="demo-advance" accessibilityRole="button">
              <Text variant="badge" color="info">
                +24 h
              </Text>
            </Tappable>
          ) : null}
        </View>
      ) : null}

      <PhotoReminderBanner chat={chat} days={request.days} me={me} sitterName={sitter.firstName} onSendPhoto={sendPhoto} />

      <ElasticScrollView scrollRef={scrollRef} style={styles.body} contentContainerStyle={styles.bodyContent} testID="chat-scroll">
        <SystemChip icon="lock" text="Messages et fichiers visibles uniquement par vous deux. Ils ne peuvent être ni modifiés ni supprimés." />
        {/* Contrat de garde for the Owner (04/12/2026): a PDF to print in two copies, until the mission ends. */}
        {me === 'owner' && chat.status !== 'completed' ? <ContractCard requestId={id} /> : null}
        {/* Care sheet (09/12/2026): only when there is something to see, until the Pet Sitter has read it. */}
        {me === 'sitter' && chat.careToSee && !chat.careReadAt && chat.status !== 'completed' ? (
          <CareAlertCard petName={petName} onOpen={() => setCareOpen(true)} />
        ) : null}
        {/* Nuit d'essai (06/12/2026): before the stay, the night, its report and the Owner's choice. */}
        {chat.trial && chat.status === 'confirmed' ? (
          <TrialNightCard
            trial={chat.trial}
            me={me}
            today={toIsoDay(new Date(nowMs + (chat.demoOffsetHours ?? 0) * 3_600_000))}
            currency={request.currency}
            sitterNetCents={mySitter ? sitterNetCents(chat.trial.cents, commissionRateFor(mySitter.pawPoints, mySitter.proUntil)) : undefined}
            petName={petName}
            sitterName={sitter.firstName}
            stayStart={request.startDate}
            stayDays={request.days}
            onReport={() => setTrialReportOpen(true)}
            onContinue={async () => report(await continueAfterTrialAny(id))}
            onCancel={() => setTrialCancelOpen(true)}
          />
        ) : null}
        {chat.messages.map((m, i) => {
          const day = dayLabel(m.createdAt);
          const sep = i === 0 || dayLabel(chat.messages[i - 1].createdAt) !== day ? <SystemChip key={`d-${m.id}`} text={day} /> : null;
          let content;
          if (m.kind === 'event') content = <SystemChip key={m.id} icon="check" text={m.body ?? ''} />;
          else if (m.kind === 'tip') content = <TipCard key={m.id} chat={chat} me={me} sitterName={sitter.firstName} ownerName={ownerName} />;
          else if (m.kind === 'firstNight')
            content = (
              <FirstNightCard
                key={m.id}
                update={chat.firstNight}
                petName={petName}
                sitterName={sitter.firstName}
                viewer={me}
                onAnswer={me === 'sitter' ? () => setFnuOpen(true) : undefined}
                onLike={me === 'owner' ? () => void likeReportAny(id) : undefined}
              />
            );
          else if (m.kind === 'walkUpdate') {
            const w = chat.walkUpdates?.find((x) => x.index === m.walkIndex);
            content = w ? (
              <WalkUpdateCard
                key={m.id}
                update={w}
                total={chat.walksTotal ?? 1}
                sitterName={sitter.firstName}
                viewer={me}
                onLike={me === 'owner' ? () => void likeReportAny(id, w.index) : undefined}
              />
            ) : null;
          } else content = <ChatBubble key={m.id} message={m} mine={m.from === me} ticks={tickState(chat, me, m.createdAt)} />;
          return (
            <View key={`w-${m.id}`}>
              {sep}
              {content}
            </View>
          );
        })}
        {/* Dog walk (05/12/2026): the next Walk Update, sent during the walk. */}
        <WalkUpdatePrompt chat={chat} me={me} petName={petName} sitterName={sitter.firstName} onOpen={() => setWalkOpen(true)} />
        {!withCodes && chat.status !== 'completed' ? (
          <MissionProgressCard
            chat={chat}
            me={me}
            startDate={request.startDate}
            isLastDay={isLastDay}
            sitterName={sitter.firstName}
            ownerName={ownerName}
            onStart={async () => report(await startMissionAny(id))}
            onEnd={async (reason) => report(await requestMissionEndAny(id, reason))}
            onConfirm={async () => report(await confirmMissionEndAny(id))}
          />
        ) : null}
        {chat.status === 'completed' ? (
          <ReviewCard
            chat={chat}
            me={me}
            otherName={me === 'owner' ? sitter.firstName : ownerName}
            onReview={() => setReviewOpen(true)}
            onTip={tipOffer ? () => setTipOpenSheet(true) : undefined}
          />
        ) : null}
      </ElasticScrollView>

      {notice ? (
        <Tappable accessibilityRole="button" onPress={() => setNotice(undefined)} style={styles.notice} testID="chat-notice">
          <Icon name="alert-circle" size={16} color="danger" />
          <Text variant="caption" color="danger" style={styles.flex}>
            {notice}
          </Text>
        </Tappable>
      ) : null}
      {chat.status === 'completed' ? null : (
        <ChatInputBar draftKey={`chat:${id}:${me}`} onSend={async (t) => report(await sendMessageAny(id, me, t))} onAttach={attach} onCamera={camera} />
      )}

      <CareSheet visible={careOpen} onClose={() => setCareOpen(false)} request={request} chat={chat} me={me} />
      <EmergencySheet visible={emergencyOpen} onClose={() => setEmergencyOpen(false)} request={request} chat={chat} me={me} />
      <Sheet visible={codesOpen} onClose={() => setCodesOpen(false)} title="Codes de la mission">
        <MissionCodes
          chat={chat}
          me={me}
          sitterName={sitter.firstName}
          ownerName={ownerName}
          petName={petName}
          isLastDay={isLastDay}
          onDropoff={finishDropoff}
          onGeneratePickup={async (reason) => {
            const r = await generatePickupAny(id, reason);
            report(r);
            return r.ok ? r.code : undefined;
          }}
          onPickup={async (code) => {
            const r = await enterPickupAny(id, code);
            if (r === 'completed') setCodesOpen(false);
            return r;
          }}
        />
        <Button label="Fermer" variant="ghost" onPress={() => setCodesOpen(false)} />
      </Sheet>

      <Sheet visible={reviewOpen} onClose={() => setReviewOpen(false)} title="Votre avis">
        <ReviewForm
          draftKey={`review:${id}:${me}`}
          role={me}
          otherName={me === 'owner' ? sitter.firstName : ownerName}
          tip={tipOffer}
          onSubmit={async (criteria, comment, tipCents) => {
            const r = await submitReviewAny(id, me, criteria, comment);
            report(r);
            if (r.ok) dropDrafts(`review:${id}:${me}`);
            if (r.ok) setReviewOpen(false);
            // The review is in; the tip is its own Stripe payment (left unpaid: « Donner un pourboire » stays).
            if (r.ok && tipCents) await sendTip(tipCents);
          }}
        />
      </Sheet>

      {tipOffer ? (
        <Sheet visible={tipOpenSheet} onClose={() => setTipOpenSheet(false)} title="Pourboire">
          <TipForm tip={tipOffer} onPay={sendTip} />
        </Sheet>
      ) : null}

      <Sheet visible={walkOpen} onClose={() => setWalkOpen(false)} title="Walk Update">
        <WalkUpdateForm
          draftKey={`walk:${id}`}
          onSubmit={async (a) => {
            const p = walkProgress(chat);
            if (!p) return setWalkOpen(false);
            const res = await sendWalkUpdateAny(id, { index: p.next, ...a, durationMin: walkMinutes(p.since, Date.now()) });
            if (res.ok) dropDrafts(`walk:${id}`);
            report(res);
            if (res.ok) setWalkOpen(false);
          }}
        />
      </Sheet>

      <Sheet visible={trialReportOpen} onClose={() => setTrialReportOpen(false)} title="Bilan de la nuit d’essai">
        <TrialReportForm
          onSubmit={async (r) => {
            const res = await sendTrialReportAny(id, r);
            if (res.ok) setTrialReportOpen(false);
            return res.ok ? undefined : res.error;
          }}
        />
      </Sheet>
      <ConfirmSheet
        visible={trialCancelOpen}
        onClose={() => setTrialCancelOpen(false)}
        title="Annuler la garde ?"
        message="Le prix de la garde vous est remboursé à 100 %. La nuit d’essai reste due au Pet Sitter."
        confirmLabel="Annuler la garde"
        destructive
        onConfirm={async () => {
          const r = await cancelMissionAny(id, 'trial');
          report(r);
          if (r.ok) router.replace({ pathname: '/request/[id]', params: { id } });
        }}
      />
      <Sheet visible={fnuOpen} onClose={() => setFnuOpen(false)} title="First Night Update">
        <FirstNightForm
          draftKey={`fnu:${id}`}
          onSubmit={async (a) => {
            const res = await answerFirstNightAny(id, a);
            if (res.ok) dropDrafts(`fnu:${id}`);
            report(res);
            if (res.ok) setFnuOpen(false);
          }}
        />
      </Sheet>
    </KeyboardAvoidingView>
  );
}

const styles = themedStyles(() => ({
  root: { flex: 1, backgroundColor: colors.chatBackground },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
    backgroundColor: colors.background,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  flex: { flex: 1 },
  codesBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.pill,
    backgroundColor: colors.brandTint,
  },
  body: { flex: 1 },
  notice: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, backgroundColor: colors.dangerSoft },
  viewBar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.xs + 2, backgroundColor: colors.infoSoft },
  viewChip: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs + 1, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.info },
  viewChipOn: { backgroundColor: colors.info },
  bodyContent: { paddingVertical: spacing.md, maxWidth: layout.maxContentWidth + 80, width: '100%', alignSelf: 'center' },
}));

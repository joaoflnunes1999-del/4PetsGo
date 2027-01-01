import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Check } from '@/components/business/StatusStep';
import { Button, Chip, Input, RevealImage, Sheet, Tappable, Text } from '@/components/ui';
import { canSend, SUPPORT_KINDS, TICKET_MAX, type SupportKind } from '@/features/support/support';
import { useT } from '@/i18n';
import { createTicket } from '@/lib/support';
import { useAppStore } from '@/store/useAppStore';
import { radius, spacing, themedStyles } from '@/theme';

type Props = {
  visible: boolean;
  onClose: () => void;
  /** Opened from « Mes signalements »: « Voir mes signalements » only closes the sheet. */
  inList?: boolean;
  /** From a mission page: the ticket is about this mission (« Mission du 28/12 avec @Tom_88 »). */
  mission?: { id: string; start: string; otherHandle?: string };
};

type Done = { kind: 'sent'; number: number } | { kind: 'limit' };

/**
 * « Signaler un problème » (founder's request of 31/12/2026, mock-ups approved): a kind, some words, an optional
 * screenshot (erased after 90 days) and, from a mission, « Joindre la conversation à mon signalement ». The server
 * numbers the ticket and refuses a third one the same day (the limit sheet then explains it).
 */
export function ReportSheet({ visible, onClose, mission, inList }: Props) {
  const t = useT();
  const uid = useAppStore((s) => s.sync?.uid);
  const [kind, setKind] = useState<SupportKind>();
  const [body, setBody] = useState('');
  const [chat, setChat] = useState(false);
  const [shot, setShot] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [done, setDone] = useState<Done>();
  // Each opening starts empty; the draft is kept while the sheet slides away (no flash of the form).
  const [open, setOpen] = useState(visible);
  if (visible !== open) {
    setOpen(visible);
    if (visible) {
      setKind(undefined);
      setBody('');
      setChat(false);
      setShot(undefined);
      setError(undefined);
      setDone(undefined);
    }
  }
  const close = onClose;

  const pick = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (!res.canceled && res.assets[0]) setShot(res.assets[0].uri);
  };
  const send = async () => {
    if (!kind || busy) return;
    setBusy(true);
    setError(undefined);
    const r = await createTicket({ kind, body, missionId: mission?.id, includeChat: chat, screenshotUri: shot, uid });
    setBusy(false);
    if (r.ok) setDone({ kind: 'sent', number: r.number });
    else if (r.limit) setDone({ kind: 'limit' });
    else setError(r.error);
  };
  const openList = () => {
    close();
    // Opened from « Mes signalements » itself: that screen stays, no second one on top.
    if (!inList) router.push('/support');
  };
  const dm = mission ? `${mission.start.slice(8, 10)}/${mission.start.slice(5, 7)}` : '';

  if (done?.kind === 'limit')
    return (
      <Sheet visible={visible} onClose={close} title="Vous avez déjà envoyé 2 signalements aujourd’hui">
        <Text variant="body" testID="support-limit">
          Vous pourrez en envoyer un autre demain. Pour compléter un signalement, répondez dans « Mes signalements ».
        </Text>
        <Button label="Voir mes signalements" onPress={openList} testID="support-limit-list" />
        <Button label="Fermer" variant="ghost" onPress={close} />
      </Sheet>
    );
  if (done?.kind === 'sent')
    return (
      <Sheet visible={visible} onClose={close} title="Signalement envoyé">
        <Text variant="body" testID="support-sent" raw>
          {t('Votre signalement n° {0} est arrivé à l’équipe 4PetsGo. La réponse arrivera dans « Mes signalements ».').replace('{0}', String(done.number))}
        </Text>
        <Button label="Voir mes signalements" onPress={openList} testID="support-sent-list" />
        <Button label="Fermer" variant="ghost" onPress={close} />
      </Sheet>
    );
  return (
    <Sheet visible={visible} onClose={close} title="Signaler un problème">
      <Text variant="callout" color="textMuted" raw>
        {mission
          ? `${t(mission.otherHandle ? 'Mission du {0} avec @{1}.' : 'Mission du {0}.').replace('{0}', dm).replace('{1}', mission.otherHandle ?? '')} ${t('Votre message arrive directement à l’équipe 4PetsGo.')}`
          : t('Votre message arrive directement à l’équipe 4PetsGo.')}
      </Text>
      <View style={styles.kinds} accessibilityRole="radiogroup">
        {SUPPORT_KINDS.map((k) => (
          <Chip key={k.kind} label={k.label} selected={kind === k.kind} onPress={() => setKind(k.kind)} testID={`support-kind-${k.kind}`} />
        ))}
      </View>
      <Input multiline value={body} onChangeText={setBody} placeholder="Décrivez ce qui s’est passé…" maxLength={TICKET_MAX} testID="support-body" />
      {mission ? (
        <View style={styles.chat}>
          <Check on={chat} label="Joindre la conversation à mon signalement" onPress={() => setChat((v) => !v)} testID="support-chat" />
          <Text variant="caption" color="textMuted" style={styles.chatHint}>
            Seule l’équipe 4PetsGo la lira, pour ce signalement.
          </Text>
        </View>
      ) : null}
      {shot ? (
        <View style={styles.shotRow} testID="support-shot">
          <RevealImage source={{ uri: shot }} style={styles.shot} contentFit="cover" />
          <Text variant="callout" style={styles.flex}>
            Capture d’écran jointe
          </Text>
          <Tappable accessibilityRole="button" onPress={() => setShot(undefined)} testID="support-shot-remove">
            <Text variant="callout" color="primary">
              Retirer
            </Text>
          </Tappable>
        </View>
      ) : (
        <Button label="Ajouter une capture d’écran" icon="image" variant="secondary" onPress={pick} testID="support-shot-add" />
      )}
      {error ? (
        <Text variant="callout" color="danger" testID="support-error">
          {error}
        </Text>
      ) : null}
      <Button label="Envoyer" disabled={!canSend(kind, body)} loading={busy} onPress={send} testID="support-send" />
      {shot ? (
        <Text variant="caption" color="textMuted" style={styles.center}>
          La capture est effacée après 90 jours.
        </Text>
      ) : null}
    </Sheet>
  );
}

const styles = themedStyles(() => ({
  flex: { flex: 1 },
  kinds: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: spacing.xs },
  chat: { gap: spacing.xxs },
  chatHint: { paddingLeft: 32 },
  shotRow: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: spacing.sm },
  shot: { width: 44, height: 44, borderRadius: radius.sm },
  center: { textAlign: 'center' as const },
}));

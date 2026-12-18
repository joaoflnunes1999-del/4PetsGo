import { useState } from 'react';
import { View } from 'react-native';

import { Button, Icon, Text, Tappable } from '@/components/ui';
import { autoEndAt, missionStep } from '@/features/booking/missionFlow';
import { PICKUP_REASON_LABELS, type ChatParty, type MissionChat, type PickupReason } from '@/features/chat/types';
import { formatDateTime, formatDay } from '@/lib/dates';
import { colors, radius, spacing, themedStyles } from '@/theme';

type Props = {
  chat: MissionChat;
  me: ChatParty;
  startDate: string;
  isLastDay: boolean;
  sitterName: string;
  ownerName: string;
  onStart: () => Promise<void>;
  onEnd: (reason?: PickupReason) => Promise<void>;
  onConfirm: () => Promise<void>;
};

const EARLY_CONSEQUENCE: Record<'early_owner' | 'early_sitter', string> = {
  early_owner: 'Aucun remboursement pour le propriétaire.',
  early_sitter: 'Le propriétaire ne paiera que les jours effectués.',
};

/**
 * Home visits and dog walks (founder's decision of 04/12/2026): no hand-over codes, the Owner and the Pet Sitter may
 * not meet. The Pet Sitter starts the mission from its first day and ends it; the Owner confirms « Tout s'est bien
 * passé », or the mission ends by itself 24 hours later. Shown at the bottom of the chat until the mission ends.
 */
export function MissionProgressCard({ chat, me, startDate, isLastDay, sitterName, ownerName, onStart, onEnd, onConfirm }: Props) {
  const [busy, setBusy] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [reason, setReason] = useState<'early_owner' | 'early_sitter'>();
  const step = missionStep(chat, me, startDate);
  if (step === 'done') return null;

  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    await fn();
    setBusy(false);
  };

  const autoEnd = chat.endRequestedAt ? formatDateTime(autoEndAt(chat.endRequestedAt).toISOString()) : '';
  let icon: 'play-circle' | 'clock' | 'flag' | 'check-circle' = 'clock';
  let title = '';
  let body: React.ReactNode = null;
  let action: React.ReactNode = null;

  switch (step) {
    case 'sitter-wait-start':
      title = 'Mission à venir';
      body = (
        <Text variant="caption" color="textMuted">
          Vous pourrez commencer la mission à partir du {formatDay(startDate)}. Pas de code à échanger pour les visites et les promenades.
        </Text>
      );
      break;
    case 'sitter-start':
      icon = 'play-circle';
      title = 'Commencer la mission';
      body = (
        <Text variant="caption" color="textMuted">
          Touchez « Commencer la mission » quand vous commencez. Votre rémunération est alors réservée jusqu’à la fin de la mission.
        </Text>
      );
      action = <Button label="Commencer la mission" icon="play" loading={busy} onPress={() => run(onStart)} testID="mission-start" />;
      break;
    case 'owner-wait-start':
      title = 'Mission à venir';
      body = (
        <Text variant="caption" color="textMuted">
          Pas de code à donner pour les visites et les promenades : {sitterName} commencera la mission dans l’app le {formatDay(startDate)}.
        </Text>
      );
      break;
    case 'sitter-end':
      icon = 'flag';
      title = 'Mission en cours';
      body = isLastDay ? (
        <Text variant="caption" color="textMuted">
          Une fois votre dernière visite ou promenade faite, touchez « Terminer la mission ». {ownerName} confirmera que tout s’est bien
          passé.
        </Text>
      ) : (
        <Text variant="caption" color="textMuted">
          Touchez « Terminer la mission » au dernier jour. Si elle se termine plus tôt, indiquez pourquoi.
        </Text>
      );
      action = (
        <View style={styles.actions}>
          {!isLastDay && choosing
            ? (['early_owner', 'early_sitter'] as const).map((r) => (
                <Tappable
                  key={r}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: reason === r }}
                  onPress={() => setReason(r)}
                  style={[styles.option, reason === r ? styles.optionOn : null]}
                  testID={`mission-end-reason-${r}`}>
                  <Text variant="bodyStrong">{PICKUP_REASON_LABELS[r]}</Text>
                  <Text variant="caption" color="textMuted">
                    {EARLY_CONSEQUENCE[r]}
                  </Text>
                </Tappable>
              ))
            : null}
          <Button
            label="Terminer la mission"
            icon="flag"
            variant={isLastDay || choosing ? 'primary' : 'secondary'}
            disabled={!isLastDay && choosing && !reason}
            loading={busy}
            onPress={() => {
              if (!isLastDay && !choosing) return setChoosing(true);
              void run(() => onEnd(isLastDay ? undefined : reason));
            }}
            testID="mission-end"
          />
        </View>
      );
      break;
    case 'owner-running':
      icon = 'play-circle';
      title = 'Mission en cours';
      body = (
        <Text variant="caption" color="textMuted">
          {sitterName} a commencé la mission. À la fin, vous confirmerez ici que tout s’est bien passé.
        </Text>
      );
      break;
    case 'sitter-wait-owner':
      icon = 'check-circle';
      title = 'En attente de confirmation';
      body = (
        <Text variant="caption" color="textMuted">
          {ownerName} doit confirmer que tout s’est bien passé. Sans réponse, la mission se termine automatiquement le {autoEnd} et votre
          rémunération devient disponible.
        </Text>
      );
      break;
    case 'owner-confirm':
      icon = 'check-circle';
      title = 'Le Pet Sitter a terminé la mission';
      body = (
        <View style={styles.lines}>
          <Text variant="caption" color="textMuted">
            {PICKUP_REASON_LABELS[chat.endReason ?? 'completed']}
          </Text>
          <Text variant="caption" color="textMuted">
            Confirmez que tout s’est bien passé. Sans réponse, la mission se termine automatiquement le {autoEnd}.
          </Text>
        </View>
      );
      action = (
        <Button label="Tout s’est bien passé" icon="check" loading={busy} onPress={() => run(onConfirm)} testID="mission-confirm-end" />
      );
      break;
  }

  return (
    <View style={styles.card} testID={`mission-step-${step}`}>
      <View style={styles.row}>
        <View style={styles.icon}>
          <Icon name={icon} size={18} color="primary" />
        </View>
        <View style={styles.flex}>
          <Text variant="bodyStrong">{title}</Text>
          {body}
        </View>
      </View>
      {action}
    </View>
  );
}

const styles = themedStyles(() => ({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  icon: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.brandSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
  actions: { gap: spacing.sm },
  lines: { gap: 2 },
  option: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    gap: 2,
  },
  optionOn: { borderColor: colors.action, backgroundColor: colors.brandTint },
}));

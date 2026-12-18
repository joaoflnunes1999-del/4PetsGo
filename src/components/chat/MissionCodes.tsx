import { useState } from 'react';
import { View } from 'react-native';

import { Button, Icon, Text, Tappable } from '@/components/ui';
import { PICKUP_REASON_LABELS, type ChatParty, type MissionChat, type PickupReason } from '@/features/chat/types';
import { colors, radius, spacing, themedStyles } from '@/theme';

import { DropoffCodeEntry } from './DropoffCodeEntry';
import { QrCode } from './QrCode';

type Props = {
  chat: MissionChat;
  me: ChatParty;
  sitterName: string;
  ownerName: string;
  petName: string;
  isLastDay: boolean;
  onDropoff: (code: string) => Promise<'started' | 'invalid' | 'locked_out' | { error: string }>;
  onGeneratePickup: (reason?: PickupReason) => Promise<string | undefined>;
  onPickup: (code: string) => Promise<'completed' | 'invalid' | 'locked_out' | { error: string }>;
};

const EARLY_CONSEQUENCE: Record<'early_owner' | 'early_sitter', string> = {
  early_owner: 'Aucun remboursement pour le propriétaire.',
  early_sitter: 'Le propriétaire ne paiera que les jours effectués.',
};

/** The code to give: its QR code (scanned by the other party, 09/12/2026), then the 6 digits below. */
function BigCode({ code, testID }: { code: string; testID: string }) {
  return (
    <View style={styles.give}>
      <QrCode code={code} testID={`${testID}-qr`} />
      <Text variant="caption" color="textMuted" align="center">
        ou le code
      </Text>
      <Text style={styles.code} testID={testID}>
        {code.slice(0, 3)} {code.slice(3)}
      </Text>
    </View>
  );
}

/** Content of the "Codes" sheet, by mission status and by who is looking. */
export function MissionCodes({ chat, me, sitterName, ownerName, petName, isLastDay, onDropoff, onGeneratePickup, onPickup }: Props) {
  const [reason, setReason] = useState<'early_owner' | 'early_sitter'>();
  const [generating, setGenerating] = useState(false);

  if (chat.status === 'completed') {
    return (
      <View style={styles.box}>
        <Icon name="check-circle" size={28} color="success" />
        <Text variant="body" align="center">
          Mission terminée. {petName} a été récupéré.
        </Text>
      </View>
    );
  }

  // ---- Before the hand-over ----
  if (chat.status === 'confirmed') {
    if (me === 'owner') {
      return (
        <View style={styles.box}>
          <Text variant="caption" color="textMuted" align="center">
            À donner à {sitterName} au moment où vous lui confiez {petName}
          </Text>
          <BigCode code={chat.dropoffCode} testID="dropoff-code" />
          <View style={styles.warning}>
            <Icon name="alert-triangle" size={16} color="warning" />
            <Text variant="caption" style={styles.flex}>
              Ce code ne doit être donné qu’au moment de la remise de votre animal au Pet Sitter.
            </Text>
          </View>
        </View>
      );
    }
    return (
      <View style={styles.box}>
        <Text variant="title" align="center">
          Remise de {petName}
        </Text>
        <Text variant="callout" color="textMuted" align="center">
          Scannez le QR code de {ownerName} ou saisissez son code au moment où il vous confie {petName}. Votre rémunération sera alors
          réservée jusqu’à la fin de la mission.
        </Text>
        <DropoffCodeEntry onSubmit={onDropoff} />
      </View>
    );
  }

  // ---- During the mission ----
  if (me === 'sitter') {
    if (chat.pickupCode) {
      return (
        <View style={styles.box}>
          <Text variant="caption" color="textMuted" align="center">
            Donnez ce code à {ownerName} quand il récupère {petName}
          </Text>
          <BigCode code={chat.pickupCode} testID="pickup-code" />
          <Text variant="caption" color="textMuted" align="center">
            {PICKUP_REASON_LABELS[chat.pickupReason!]}
          </Text>
        </View>
      );
    }
    return (
      <View style={styles.box}>
        <Text variant="title" align="center">
          Code de fin de mission
        </Text>
        {isLastDay ? (
          <Text variant="callout" color="textMuted" align="center">
            Générez le code au moment où {ownerName} vient chercher {petName}.
          </Text>
        ) : (
          <>
            <Text variant="callout" color="textMuted" align="center">
              La mission n’est pas encore terminée. Pourquoi se termine-t-elle plus tôt ?
            </Text>
            {(['early_owner', 'early_sitter'] as const).map((r) => (
              <Tappable
                key={r}
                accessibilityRole="radio"
                accessibilityState={{ checked: reason === r }}
                onPress={() => setReason(r)}
                style={[styles.option, reason === r ? styles.optionOn : null]}
                testID={`pickup-reason-${r}`}>
                <Text variant="bodyStrong">{PICKUP_REASON_LABELS[r]}</Text>
                <Text variant="caption" color="textMuted">
                  {EARLY_CONSEQUENCE[r]}
                </Text>
              </Tappable>
            ))}
          </>
        )}
        <Button
          label="Générer le code de remise"
          icon="key"
          disabled={!isLastDay && !reason}
          loading={generating}
          onPress={async () => {
            if (generating) return;
            setGenerating(true);
            await onGeneratePickup(isLastDay ? undefined : reason);
            setGenerating(false);
          }}
          testID="pickup-generate"
        />
      </View>
    );
  }

  return (
    <View style={styles.box}>
      {chat.pickupReason ? (
        <>
          <Text variant="title" align="center">
            Récupérer {petName}
          </Text>
          <Text variant="callout" color="textMuted" align="center">
            {PICKUP_REASON_LABELS[chat.pickupReason!]}. Scannez le QR code de {sitterName} ou saisissez son code pour valider la fin de la mission.
          </Text>
          <DropoffCodeEntry
            onSubmit={async (c) => {
              const r = await onPickup(c);
              return r === 'completed' ? 'started' : r;
            }}
            label="Valider la fin de mission"
            testPrefix="pickup"
          />
        </>
      ) : (
        <Text variant="body" color="textMuted" align="center">
          Quand vous récupérerez {petName}, {sitterName} vous montrera un QR code de fin de mission à scanner ici.
        </Text>
      )}
    </View>
  );
}

const styles = themedStyles(() => ({
  box: { gap: spacing.md },
  flex: { flex: 1 },
  give: { gap: spacing.sm },
  code: { textAlign: 'center', fontSize: 40, lineHeight: 48, letterSpacing: 6, fontWeight: '700', fontVariant: ['tabular-nums'], color: colors.text },
  warning: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start', backgroundColor: colors.warningSoft, padding: spacing.md, borderRadius: radius.md },
  option: { padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, gap: 2 },
  optionOn: { borderColor: colors.action, backgroundColor: colors.brandTint },
}));

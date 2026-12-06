import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Chip, Icon, Input, Text } from '@/components/ui';
import type { Currency } from '@/domain/types';
import {
  TRIAL_ATE_LABELS,
  TRIAL_MOOD_LABELS,
  TRIAL_SLEPT_LABELS,
  trialStep,
  type TrialAte,
  type TrialMood,
  type TrialSlept,
} from '@/features/booking/trialNight';
import type { ChatParty, TrialNight, TrialReport } from '@/features/chat/types';
import { formatMoney } from '@/features/pricing/pricing';
import { formatDay } from '@/lib/dates';
import { useT } from '@/i18n';
import { colors, radius, spacing } from '@/theme';

type Props = {
  trial: TrialNight;
  me: ChatParty;
  /** Today (YYYY-MM-DD), on the chat's clock. */
  today: string;
  currency: Currency;
  /** What the Pet Sitter receives for the night (commission taken off), shown to them only. */
  sitterNetCents?: number;
  petName: string;
  sitterName: string;
  onReport: () => void;
  onContinue: () => void;
  onCancel: () => void;
};

/**
 * « Nuit d'essai » in the mission chat (founder's decision of 06/12/2026): before the night, what happens; after it,
 * the Pet Sitter's « Bilan de la nuit d'essai » (no photo) and the Owner's choice: « On continue » or « Annuler la
 * garde » (100 % of the stay back; the night stays paid to the Pet Sitter).
 */
export function TrialNightCard({ trial, me, today, currency, sitterNetCents, petName, sitterName, onReport, onContinue, onCancel }: Props) {
  const step = trialStep({ date: trial.date, status: trial.status, reported: !!trial.report }, today);
  const t = useT();
  const price = trial.cents === 0 ? t('Gratuite') : formatMoney(me === 'sitter' && sitterNetCents !== undefined ? sitterNetCents : trial.cents, currency);
  if (step === 'continued') {
    return (
      <View style={[styles.card, styles.done]} testID="trial-card-continued">
        <View style={styles.row}>
          <Icon name="check-circle" size={18} color="success" />
          <Text variant="callout" style={styles.flex}>
            {me === 'owner'
              ? 'Nuit d’essai réussie : vous avez choisi de continuer. Les conditions d’annulation habituelles s’appliquent.'
              : 'Nuit d’essai réussie : le propriétaire continue avec vous.'}
          </Text>
        </View>
        {trial.report ? <ReportLines report={trial.report} /> : null}
      </View>
    );
  }
  return (
    <View style={styles.card} testID={`trial-card-${step}`}>
      <View style={styles.row}>
        <View style={styles.icon}>
          <Icon name="mci:weather-night" size={18} color="primary" />
        </View>
        <View style={styles.flex}>
          <Text variant="bodyStrong">{step === 'before' ? 'Nuit d’essai' : 'Bilan de la nuit d’essai'}</Text>
          <Text variant="caption" color="textMuted" raw>
            {`${t(formatDay(trial.date))} · ${price}`}
          </Text>
        </View>
      </View>
      {step === 'before' ? (
        <Text variant="caption" color="textMuted">
          {me === 'sitter'
            ? `Accueillez ${petName} pour une nuit. Le lendemain, envoyez le bilan de la nuit d’essai au propriétaire.`
            : `${sitterName} accueille ${petName} pour une nuit. Ensuite, vous recevez son bilan et vous choisissez de continuer ou d’annuler la garde.`}
        </Text>
      ) : null}
      {trial.report ? <ReportLines report={trial.report} /> : null}
      {step === 'report' && me === 'sitter' ? <Button label="Envoyer le bilan de la nuit d’essai" icon="send" onPress={onReport} testID="trial-report-open" /> : null}
      {step === 'report' && me === 'owner' ? (
        <Text variant="caption" color="textMuted" testID="trial-waiting">
          {`${sitterName} va vous envoyer le bilan de la nuit. Vous pouvez déjà choisir.`}
        </Text>
      ) : null}
      {step !== 'before' && me === 'owner' ? (
        <>
          <Button label="On continue" icon="check" onPress={onContinue} testID="trial-continue" />
          <Button label="Annuler la garde" variant="ghost" icon="x-circle" onPress={onCancel} testID="trial-cancel" />
          <Text variant="caption" color="textMuted" align="center">
            Annuler maintenant : 100 % du prix de la garde remboursé. La nuit d’essai reste due au Pet Sitter.
          </Text>
        </>
      ) : null}
      {step === 'decide' && me === 'sitter' ? (
        <Text variant="caption" color="textMuted">
          Bilan envoyé. Le propriétaire choisit maintenant de continuer ou non.
        </Text>
      ) : null}
    </View>
  );
}

function ReportLines({ report }: { report: TrialReport }) {
  return (
    <View style={styles.report} testID="trial-report">
      <Line icon="mci:sleep" label="Sommeil" value={TRIAL_SLEPT_LABELS[report.slept]} />
      <Line icon="mci:food-drumstick" label="Repas" value={TRIAL_ATE_LABELS[report.ate]} />
      <Line icon="smile" label="Comportement" value={TRIAL_MOOD_LABELS[report.mood]} />
      {report.comment ? (
        <Text variant="callout" raw>
          {`« ${report.comment} »`}
        </Text>
      ) : null}
    </View>
  );
}

function Line({ icon, label, value }: { icon: Parameters<typeof Icon>[0]['name']; label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Icon name={icon} size={16} color="primary" />
      <Text variant="caption" color="textMuted" style={styles.label}>
        {label}
      </Text>
      <Text variant="callout" style={styles.flex}>
        {value}
      </Text>
    </View>
  );
}

/** The Pet Sitter's report: three quick answers and a word, no photo. */
export function TrialReportForm({ onSubmit }: { onSubmit: (r: Omit<TrialReport, 'sentAt'>) => Promise<string | undefined> }) {
  const [slept, setSlept] = useState<TrialSlept>();
  const [ate, setAte] = useState<TrialAte>();
  const [mood, setMood] = useState<TrialMood>();
  const [comment, setComment] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const group = <K extends string>(title: string, labels: Record<K, string>, value: K | undefined, set: (k: K) => void, id: string) => (
    <View style={styles.group}>
      <Text variant="label" color="textMuted">
        {title}
      </Text>
      <View style={styles.chips}>
        {(Object.keys(labels) as K[]).map((k) => (
          <Chip key={k} label={labels[k]} selected={value === k} onPress={() => set(k)} testID={`trial-${id}-${k}`} />
        ))}
      </View>
    </View>
  );
  return (
    <View style={styles.form}>
      {group('A-t-il dormi ?', TRIAL_SLEPT_LABELS, slept, setSlept, 'slept')}
      {group('A-t-il mangé ?', TRIAL_ATE_LABELS, ate, setAte, 'ate')}
      {group('Comportement', TRIAL_MOOD_LABELS, mood, setMood, 'mood')}
      <Input label="Un mot pour le propriétaire (facultatif)" value={comment} onChangeText={setComment} multiline maxLength={600} testID="trial-comment" />
      {error ? (
        <Text variant="caption" color="danger">
          {error}
        </Text>
      ) : null}
      <Button
        label="Envoyer le bilan"
        disabled={!slept || !ate || !mood}
        loading={busy}
        onPress={async () => {
          if (!slept || !ate || !mood) return;
          setBusy(true);
          setError(await onSubmit({ slept, ate, mood, comment: comment.trim() || undefined }));
          setBusy(false);
        }}
        testID="trial-report-send"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1.5, borderColor: colors.primarySoft, padding: spacing.md, gap: spacing.sm, marginVertical: spacing.sm },
  done: { borderColor: colors.success },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  icon: { width: 36, height: 36, borderRadius: radius.pill, backgroundColor: colors.brandSurface, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  label: { width: 110 },
  report: { gap: spacing.xs, padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.brandSurface },
  form: { gap: spacing.md },
  group: { gap: spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
});

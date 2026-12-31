import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Section } from '@/components/admin/AdminParts';
import { Button, Card, Input, Text } from '@/components/ui';
import { formatMoney } from '@/features/pricing/pricing';
import { adminMarkContacted, fetchIndividualWatch, type IndividualWatch, type IndividualWatchRow } from '@/lib/admin';
import { formatDay } from '@/lib/dates';
import { spacing, themedStyles } from '@/theme';

const day = (iso: string) => `${formatDay(iso.slice(0, 10))} ${iso.slice(0, 4)}`;
const amountsText = (a: Record<string, number>) =>
  Object.entries(a)
    .map(([cur, cents]) => formatMoney(cents, cur as 'EUR' | 'CHF'))
    .join(' · ');

/**
 * « Particuliers à surveiller » (legal review, block B4, mock-up approved on 31/12/2026; admin only, French only): the
 * Pet Sitters acting as individuals who passed a limit of the last 12 months. Nothing is blocked and the Pet Sitter
 * is told nothing; « Contacté le… » keeps the follow-up. The limits are set in private.app_settings (⚠️ the lawyer's).
 */
export function IndividualsSection() {
  const [data, setData] = useState<IndividualWatch>();
  const [error, setError] = useState<string>();

  const load = async () => {
    const r = await fetchIndividualWatch();
    if (r.ok) setData(r.value);
    else setError(r.error);
  };
  useEffect(() => {
    let alive = true;
    fetchIndividualWatch().then((r) => alive && (r.ok ? setData(r.value) : setError(r.error)));
    return () => {
      alive = false;
    };
  }, []);

  return <IndividualsList data={data} error={error} onMark={async (id, note) => {
    const r = await adminMarkContacted(id, note);
    if (r.ok) await load();
    return r.ok ? undefined : r.error;
  }} />;
}

/** The list itself (data given): limits, one card per Pet Sitter, « Contacté aujourd’hui » with an optional note. */
export function IndividualsList({ data, error, onMark }: { data?: IndividualWatch; error?: string; onMark: (sitterId: string, note?: string) => Promise<string | undefined> }) {
  return (
    <Section title="Particuliers à surveiller" testID="admin-individuals">
      <Text variant="callout" color="textMuted">
        {data
          ? `Pet Sitters « particuliers » au-delà de ${data.missions_limit} missions ou de ${formatMoney(data.cents_limit, 'EUR')} reçus sur les 12 derniers mois. Rien n’est bloqué et le Pet Sitter n’est pas prévenu. Seuils réglés dans private.app_settings, à fixer avec l’avocat.`
          : 'Chargement…'}
      </Text>
      {error ? (
        <Text variant="callout" color="danger">
          {error}
        </Text>
      ) : null}
      {data && !data.rows.length ? (
        <Text variant="callout" color="textMuted" testID="admin-individuals-empty">
          Aucun particulier au-delà des seuils.
        </Text>
      ) : null}
      {data?.rows.map((r) => <WatchRow key={r.sitter_id} row={r} onMark={onMark} />)}
    </Section>
  );
}

function WatchRow({ row, onMark }: { row: IndividualWatchRow; onMark: (sitterId: string, note?: string) => Promise<string | undefined> }) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const mark = async () => {
    setBusy(true);
    const failed = await onMark(row.sitter_id, note.trim() || undefined);
    setBusy(false);
    setError(failed);
    if (!failed) setNote('');
  };
  return (
    <Card tone="muted" style={styles.row} testID={`admin-individual-${row.sitter_id}`}>
      <Text variant="bodyStrong" raw>
        {`@${row.handle ?? 'membre'}`}
      </Text>
      <Text variant="callout" raw>
        {`${row.missions} missions · ${amountsText(row.amounts)} · seuil passé le ${day(row.crossed_at)}`}
      </Text>
      <Text variant="caption" color="textMuted" raw>
        {row.contacted_at ? `Contacté le ${day(row.contacted_at)}` : 'Pas encore contacté'}
      </Text>
      <View style={styles.actions}>
        <Input label="Note (facultatif)" value={note} onChangeText={setNote} maxLength={500} />
        <Button label="Contacté aujourd’hui" variant="secondary" size="sm" loading={busy} onPress={mark} testID={`admin-contacted-${row.sitter_id}`} />
      </View>
      {error ? (
        <Text variant="callout" color="danger">
          {error}
        </Text>
      ) : null}
    </Card>
  );
}

const styles = themedStyles(() => ({
  row: { gap: spacing.xs },
  actions: { gap: spacing.xs },
}));

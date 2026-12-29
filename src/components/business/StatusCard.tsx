import { useState } from 'react';
import { View } from 'react-native';

import { Button, Card, Sheet, Text } from '@/components/ui';
import { businessCountryFor, businessNumber, formatBusinessNumber, isValidBusinessNumber } from '@/features/business/business';
import { getCity } from '@/features/sitters/cities';
import { useAppStore } from '@/store/useAppStore';
import { spacing, themedStyles } from '@/theme';

import { lookupBlocks, type StatusDraft, StatusStep, useBusinessLookup } from './StatusStep';

const FAILURES: Record<string, string> = {
  NOT_FOUND: 'Aucune entreprise avec ce numéro dans le registre officiel.',
  INACTIVE: 'Cette entreprise est fermée dans le registre officiel.',
  NAME_MISMATCH: 'Votre nom de famille n’apparaît pas dans le registre pour cette entreprise.',
  BUSINESS_TAKEN: 'Ce numéro est déjà utilisé par un autre Pet Sitter.',
};

/** « Mon statut » in the profile editor: the status, the register's answer, and a sheet to change it (29/12/2026). */
export function StatusCard() {
  const sitter = useAppStore((s) => s.mySitter);
  const update = useAppStore((s) => s.updateMySitter);
  const [draft, setDraft] = useState<StatusDraft>();
  const pro = draft?.status === 'professional';
  const lookup = useBusinessLookup(draft?.country ?? 'FR', draft?.number ?? '', !!draft && pro);
  if (!sitter) return null;
  const isPro = sitter.sitterStatus === 'professional';
  const check = sitter.businessCheck;
  const state = !isPro
    ? 'Particulier'
    : sitter.businessVerifiedAt
      ? 'Professionnel vérifié'
      : check && check.number === sitter.business?.number && check.failure
        ? 'Professionnel · non vérifié'
        : 'Professionnel · vérification en cours';
  const canSave =
    !!draft?.status && draft.attest && (!pro || (isValidBusinessNumber(draft.country, draft.number) && !lookupBlocks(lookup)));
  const open = () =>
    setDraft({
      status: sitter.sitterStatus ?? 'individual',
      country: sitter.business?.country ?? businessCountryFor(getCity(sitter.cityId).country),
      number: sitter.business?.number ?? '',
      attest: false,
    });
  const save = () => {
    if (!draft?.status) return;
    const business = draft.status === 'professional' ? { country: draft.country, number: businessNumber(draft.country, draft.number) } : undefined;
    const same = business && sitter.business?.country === business.country && sitter.business.number === business.number;
    update({
      sitterStatus: draft.status,
      business,
      ...(same ? {} : { businessCheck: undefined, businessVerifiedAt: undefined }),
    });
    setDraft(undefined);
  };
  return (
    <Card style={styles.card} testID="edit-status">
      <View style={styles.row}>
        <View style={styles.flex}>
          <Text variant="title">Mon statut</Text>
          <Text variant="callout" color="textMuted" testID="edit-status-value">
            {state}
          </Text>
        </View>
        <Button label="Modifier" size="sm" variant="secondary" fullWidth={false} onPress={open} testID="edit-status-open" />
      </View>
      {isPro && sitter.business ? (
        <Text variant="caption" color="textMuted">
          {formatBusinessNumber(sitter.business.country, sitter.business.number)}
          {check?.name ? ` · ${check.name}` : ''}
        </Text>
      ) : null}
      {isPro && check?.failure && check.number === sitter.business?.number ? (
        <Text variant="caption" color="danger" testID="edit-status-failure">
          {FAILURES[check.failure]}
        </Text>
      ) : null}
      <Sheet visible={!!draft} onClose={() => setDraft(undefined)} title="Particulier ou professionnel ?">
        {draft ? <StatusStep draft={draft} onChange={setDraft} lookup={lookup} /> : null}
        <Button label="Enregistrer" disabled={!canSave} onPress={save} testID="edit-status-save" />
      </Sheet>
    </Card>
  );
}

const styles = themedStyles(() => ({
  card: { gap: spacing.xs + 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
}));

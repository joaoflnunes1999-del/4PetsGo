import { useState } from 'react';
import { View } from 'react-native';

import { Check } from '@/components/business/StatusStep';
import { Button, Card, Input, Sheet, Text } from '@/components/ui';
import type { Country, SitterProfile } from '@/domain/types';
import { countryName } from '@/features/locale/countries';
import { getCity } from '@/features/sitters/cities';
import { normalizeTin, taxNeeded, tinComplete, tinEnding, tinExample, tinName } from '@/features/tax/tax';
import { useT } from '@/i18n';
import { saveTaxNumber } from '@/lib/tax';
import { useAppStore } from '@/store/useAppStore';
import { colors, radius, spacing, themedStyles } from '@/theme';

/** Can this Pet Sitter be paid (DAC7)? Outside the EU, a verified business, or a tax number of their country. */
export function taxReady(sitter: SitterProfile): boolean {
  const country = getCity(sitter.cityId).country;
  return !taxNeeded(country) || !!sitter.businessVerifiedAt || sitter.taxInfo?.country === country;
}

/**
 * « Informations fiscales » in the Pet Sitter's wallet, before « Recevoir mes paiements » (DAC7; founder's decisions of
 * 29/12/2026, simplified mock-up): a Pet Sitter living in the EU gives their tax number, named as in their country and
 * checked by the server with the European Commission; never shown to Owners. Stripe's payout set-up waits for it.
 */
export function TaxCard() {
  const t = useT();
  const sitter = useAppStore((s) => s.mySitter);
  const update = useAppStore((s) => s.updateMySitter);
  const [open, setOpen] = useState(false);
  const [tin, setTin] = useState('');
  const [attest, setAttest] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  if (!sitter) return null;
  const country = getCity(sitter.cityId).country;
  const needed = taxNeeded(country);
  const byBusiness = !!sitter.businessVerifiedAt;
  const saved = sitter.taxInfo?.country === country ? sitter.taxInfo : undefined;
  const done = !needed || byBusiness || !!saved;

  const start = () => {
    setTin('');
    setAttest(false);
    setError(undefined);
    setOpen(true);
  };
  const save = async () => {
    if (busy) return;
    setBusy(true);
    setError(undefined);
    const res = await saveTaxNumber(normalizeTin(tin));
    setBusy(false);
    if (res === 'invalid') return setError('Numéro invalide');
    if (res === 'unavailable') return setError('La vérification ne répond pas. Réessayez dans un instant.');
    update({ taxInfo: { country, ending: tinEnding(tin) } });
    setOpen(false);
  };

  return (
    <Card style={styles.card} testID="tax-card">
      <View style={styles.row}>
        <Text variant="title" style={styles.flex}>
          Informations fiscales
        </Text>
        <View style={[styles.pill, done ? styles.pillDone : null]}>
          <Text variant="caption" color={done ? 'primary' : 'warning'} style={styles.bold} testID="tax-state">
            {!needed ? 'Rien à fournir' : done ? 'Enregistré' : 'À compléter'}
          </Text>
        </View>
      </View>
      <Text variant="callout" color="textMuted">
        {!needed
          ? 'Vous résidez hors de l’Union européenne : aucun numéro fiscal à fournir.'
          : byBusiness
            ? 'Votre numéro d’entreprise sert de numéro fiscal.'
            : saved
              ? `${t('Numéro fiscal se terminant par')} ••• ${saved.ending}`
              : 'La loi européenne (DAC7) nous demande votre numéro fiscal avant de vous verser vos rémunérations.'}
      </Text>
      {needed && !byBusiness ? (
        <Button
          label={saved ? 'Modifier' : 'Indiquer mon numéro fiscal'}
          variant={saved ? 'secondary' : 'primary'}
          onPress={start}
          testID="tax-open"
        />
      ) : null}
      <Sheet visible={open} onClose={() => setOpen(false)} title="Informations fiscales">
        <View style={styles.sheet}>
          <Input
            label={`${t(tinName(country))} (${t(countryName(country as Country))})`}
            required
            value={tin}
            onChangeText={(v) => {
              setTin(v.toUpperCase().slice(0, 24));
              setError(undefined);
            }}
            placeholder={tinExample(country)}
            autoCapitalize="characters"
            autoComplete="off"
            error={error}
            testID="tax-number"
          />
          <Text variant="caption" color="textMuted">
            Exigé par la loi européenne (DAC7). Jamais montré aux propriétaires.
          </Text>
          <Check on={attest} label="J’atteste que ces informations sont exactes." onPress={() => setAttest(!attest)} testID="tax-attest" />
          <Button label="Enregistrer" variant="gold" loading={busy} disabled={!attest || !tinComplete(tin)} onPress={save} testID="tax-save" />
        </View>
      </Sheet>
    </Card>
  );
}

const styles = themedStyles(() => ({
  card: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  bold: { fontWeight: '700' },
  pill: { paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: colors.warningSoft },
  pillDone: { backgroundColor: colors.brandSurface },
  sheet: { gap: spacing.md },
}));

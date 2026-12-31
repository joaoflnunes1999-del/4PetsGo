import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { ActionSheet, Button, Icon, type IconName, Input, RevealTarget, Tappable, Text } from '@/components/ui';
import type { Country } from '@/domain/types';
import {
  BUSINESS_COUNTRIES,
  type BusinessCountry,
  businessKind,
  businessNumber,
  businessNumberComplete,
  formatBusinessNumber,
  isValidBusinessNumber,
  type SitterStatus,
} from '@/features/business/business';
import { countryName } from '@/features/locale/countries';
import { type Lookup, lookupBusiness } from '@/lib/business';
import { colors, concentricRadius, radius, spacing, themedStyles } from '@/theme';

/** `noVat`: « Je n’ai pas de numéro de TVA » (no professional status then, founder's decision of 29/12/2026). */
export type StatusDraft = { status?: SitterStatus; country: BusinessCountry; number: string; attest: boolean; noVat?: boolean };

/** What the register said about the number typed (sign-up), refreshed when the number changes. */
export function useBusinessLookup(country: BusinessCountry, number: string, enabled: boolean): Lookup | 'checking' | undefined {
  const digits = businessNumber(country, number);
  const valid = enabled && isValidBusinessNumber(country, digits);
  const [answer, setAnswer] = useState<{ key: string; value: Lookup }>();
  const key = `${country}:${digits}`;
  useEffect(() => {
    if (!valid) return;
    let alive = true;
    lookupBusiness(country, digits).then((value) => alive && setAnswer({ key, value }));
    return () => {
      alive = false;
    };
  }, [valid, country, digits, key]);
  if (!valid) return undefined;
  return answer?.key === key ? answer.value : 'checking';
}

/** A number that cannot become the badge: unknown or closed in the register. */
export const lookupBlocks = (l: ReturnType<typeof useBusinessLookup>) =>
  l === 'checking' || (typeof l === 'object' && (l.kind === 'notFound' || (l.kind === 'found' && !l.active)));

/** A professional's business can go on: a register for the country, a number (with a VAT number outside FR and CH), not refused. */
export const businessReady = (draft: StatusDraft, lookup: ReturnType<typeof useBusinessLookup>) =>
  !!businessKind(draft.country) && !draft.noVat && isValidBusinessNumber(draft.country, draft.number) && !lookupBlocks(lookup);

/** No professional status for this draft: a country without a register we can read, or no VAT number. */
const noProStatus = (draft: StatusDraft) => !businessKind(draft.country) || (businessKind(draft.country) === 'vat' && !!draft.noVat);

/** Particulier or Professionnel: two buttons side by side, icon above the name (founder's mock-up of 29/12/2026). */
function Choice({ on, icon, title, onPress, testID }: { on: boolean; icon: IconName; title: string; onPress: () => void; testID: string }) {
  return (
    <Tappable accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={onPress} style={[styles.choice, on ? styles.choiceOn : null]} testID={testID}>
      <Icon name={icon} size={24} color={on ? 'primary' : 'text'} />
      <Text variant="bodyStrong" color={on ? 'primary' : 'text'} numberOfLines={1} adjustsFontSizeToFit>
        {title}
      </Text>
    </Tappable>
  );
}

export function Check({ on, label, onPress, testID }: { on: boolean; label: string; onPress: () => void; testID: string }) {
  return (
    <Tappable accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={onPress} style={styles.row} testID={testID}>
      <View style={[styles.check, on ? styles.checkOn : null]}>{on ? <Icon name="check" size={14} color="textInverse" /> : null}</View>
      <Text variant="callout" style={[styles.flex, styles.bold]}>
        {label}
      </Text>
    </Tappable>
  );
}

/** What the register answered, one line under the number (simplified mock-up of 29/12/2026). */
function LookupLine({ lookup }: { lookup: ReturnType<typeof useBusinessLookup> }) {
  if (!lookup) return null;
  if (lookup === 'checking')
    return (
      <View style={styles.row} testID="business-checking">
        <ActivityIndicator color={colors.primary} />
        <Text variant="caption" color="textMuted">
          Recherche dans le registre officiel…
        </Text>
      </View>
    );
  if (lookup.kind === 'found' && lookup.active)
    return (
      <View style={styles.row} testID="business-found">
        <Icon name="check-circle" size={18} color="primary" />
        <Text variant="callout" color="primary" style={[styles.flex, styles.bold]}>
          {lookup.name ? (
            <>
              <Text variant="callout" color="primary" style={styles.bold} raw>
                {lookup.name}
              </Text>
              {' · active'}
            </>
          ) : (
            'Numéro de TVA actif'
          )}
        </Text>
      </View>
    );
  const text =
    lookup.kind === 'found'
      ? 'Cette entreprise est fermée dans le registre officiel.'
      : lookup.kind === 'notFound'
        ? 'Aucune entreprise avec ce numéro dans le registre officiel.'
        : lookup.kind === 'unavailable'
          ? 'Le registre officiel ne répond pas : nous vérifierons ce numéro après votre inscription.'
          : 'Nous vérifierons ce numéro dans le registre officiel après votre inscription.';
  const bad = lookup.kind === 'found' || lookup.kind === 'notFound';
  return (
    <View style={styles.row} testID={bad ? 'business-not-found' : 'business-later'}>
      <Icon name={bad ? 'alert-circle' : 'clock'} size={18} color={bad ? 'danger' : 'textMuted'} />
      <Text variant="caption" color={bad ? 'danger' : 'textMuted'} style={styles.flex}>
        {text}
      </Text>
    </View>
  );
}

const NUMBER_LABEL = { siret: 'Numéro SIRET', ide: 'Numéro IDE', vat: 'Numéro de TVA' } as const;
const INVALID = { siret: 'Numéro SIRET invalide', ide: 'Numéro IDE invalide', vat: 'Numéro de TVA invalide' } as const;

/**
 * « Votre statut » (founder's decisions of 29/12/2026, approved mock-up): particulier or professionnel. A
 * professionnel gives a SIRET (France) or an IDE (Switzerland), looked up in the official register while typing;
 * the badge « Entreprise vérifiée » comes once the server has checked it under the Pet Sitter's name. Texts
 * ⚠️ à valider by a lawyer.
 */
export function StatusStep({ draft, onChange, lookup }: { draft: StatusDraft; onChange: (d: StatusDraft) => void; lookup: ReturnType<typeof useBusinessLookup> }) {
  const [countries, setCountries] = useState(false);
  const set = (patch: Partial<StatusDraft>) => onChange({ ...draft, ...patch });
  const pro = draft.status === 'professional';
  const kind = businessKind(draft.country);
  const formatError =
    kind && businessNumberComplete(draft.country, draft.number) && !isValidBusinessNumber(draft.country, draft.number) ? INVALID[kind] : undefined;
  const blocked = noProStatus(draft);
  return (
    <View style={styles.gap}>
      <RevealTarget id="status">
        <View style={styles.choices}>
          <Choice
            on={draft.status === 'individual'}
            icon="user"
            title="Particulier"
            onPress={() => set({ status: 'individual', attest: false })}
            testID="sitter-status-individual"
          />
          <Choice on={pro} icon="award" title="Professionnel" onPress={() => set({ status: 'professional', attest: false })} testID="sitter-status-professional" />
        </View>
      </RevealTarget>
      {draft.status === 'individual' ? (
        <View style={styles.note} testID="sitter-status-notice">
          <Text variant="callout">
            <Text variant="callout" style={styles.bold}>
              Garde entre particuliers.
            </Text>{' '}
            La garde est un contrat entre vous et le propriétaire (articles 1101 et suivants du Code civil). Elle doit rester occasionnelle : si elle devient une activité régulière ou votre source de revenus, vous devez vous déclarer et choisir « Professionnel ». Comme la loi l’exige, 4PetsGo déclare chaque année vos revenus perçus à l’administration fiscale (DAC7).
          </Text>
        </View>
      ) : null}
      {draft.status ? (
        // Every Pet Sitter, whatever the status (legal review of 31/12/2026). Never say the certificate is not needed.
        <View style={styles.note} testID="sitter-obligations-notice">
          <Text variant="callout">
            La garde d’animaux contre rémunération peut être soumise à des obligations (qualification, déclaration à la DDPP). Vérifiez votre situation avant votre première mission.
          </Text>
        </View>
      ) : null}
      {pro ? (
        <RevealTarget id="business">
          <View style={styles.gap}>
            <View style={styles.field}>
              <Text variant="label" color="textMuted">
                Pays de l’entreprise
              </Text>
              <Tappable accessibilityRole="button" onPress={() => setCountries(true)} style={styles.select} testID="sitter-business-country">
                <Text variant="bodyStrong" style={styles.flex}>
                  {countryName(draft.country as Country)}
                </Text>
                <Icon name="chevron-down" size={18} color="textMuted" />
              </Tappable>
            </View>
            {kind === 'vat' ? (
              <Tappable
                accessibilityRole="checkbox"
                accessibilityState={{ checked: !!draft.noVat }}
                onPress={() => set({ noVat: !draft.noVat, attest: false })}
                style={styles.row}
                testID="sitter-business-novat"
              >
                <View style={[styles.check, draft.noVat ? styles.checkOn : null]}>{draft.noVat ? <Icon name="check" size={14} color="textInverse" /> : null}</View>
                <Text variant="callout" style={[styles.flex, styles.bold]}>
                  Je n’ai pas de numéro de TVA
                </Text>
              </Tappable>
            ) : null}
            {blocked ? (
              <View style={styles.gap}>
                <View style={styles.warn} testID="sitter-business-unavailable">
                  <Text variant="callout" color="warning">
                    {kind ? 'Sans numéro de TVA, inscrivez-vous comme particulier.' : 'Dans ce pays, inscrivez-vous comme particulier.'}
                  </Text>
                </View>
                <Button
                  label="Continuer comme particulier"
                  variant="secondary"
                  onPress={() => set({ status: 'individual', noVat: false, attest: false })}
                  testID="sitter-business-as-individual"
                />
              </View>
            ) : kind ? (
              <>
                <Input
                  label={NUMBER_LABEL[kind]}
                  required
                  value={formatBusinessNumber(draft.country, draft.number)}
                  onChangeText={(v) => set({ number: businessNumber(draft.country, v) })}
                  placeholder={kind === 'siret' ? '123 456 789 00012' : kind === 'ide' ? 'CHE-123.456.789' : formatBusinessNumber(draft.country, '123456789')}
                  keyboardType={kind === 'vat' ? 'default' : 'number-pad'}
                  autoCapitalize="characters"
                  autoComplete="off"
                  error={formatError}
                  testID="sitter-business-number"
                />
                <LookupLine lookup={formatError ? undefined : lookup} />
              </>
            ) : null}
          </View>
        </RevealTarget>
      ) : null}
      {draft.status && !(pro && blocked) ? (
        <RevealTarget id="statusAttest">
          <Check
            on={draft.attest}
            label={pro ? 'J’atteste que ces informations sont exactes.' : 'J’atteste agir en tant que particulier et j’ai lu ces informations.'}
            onPress={() => set({ attest: !draft.attest })}
            testID="sitter-status-attest"
          />
        </RevealTarget>
      ) : null}
      <ActionSheet
        visible={countries}
        onClose={() => setCountries(false)}
        title="Pays de l’entreprise"
        actions={BUSINESS_COUNTRIES.map((c) => ({
          label: countryName(c as Country),
          icon: c === draft.country ? ('check' as const) : undefined,
          onPress: () => set({ country: c, number: '', noVat: false, attest: false }),
          testID: `business-country-${c}`,
        }))}
      />
    </View>
  );
}

const styles = themedStyles(() => ({
  gap: { gap: spacing.sm + 2 },
  flex: { flex: 1 },
  bold: { fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  choices: { flexDirection: 'row', gap: spacing.sm + 2 },
  choice: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs + 2,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderRadius: concentricRadius(radius.lg, spacing.md),
    borderWidth: 1.5,
    borderColor: colors.fieldBorder,
    backgroundColor: colors.surface,
  },
  choiceOn: { borderColor: colors.selectedBorder, backgroundColor: colors.brandSurface },
  note: {
    padding: spacing.sm + 4,
    borderRadius: concentricRadius(radius.lg, spacing.md),
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  field: { gap: spacing.xs + 2 },
  select: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: concentricRadius(radius.lg, spacing.md),
    borderWidth: 1,
    borderColor: colors.fieldBorder,
    backgroundColor: colors.surface,
  },
  warn: { padding: spacing.sm + 4, borderRadius: concentricRadius(radius.lg, spacing.md), backgroundColor: colors.warningSoft },
  check: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: colors.primary },
}));

import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Icon, type IconName, Input, RevealTarget, Tappable, Text } from '@/components/ui';
import {
  type BusinessCountry,
  businessNumber,
  formatBusinessNumber,
  isValidBusinessNumber,
  type SitterStatus,
} from '@/features/business/business';
import { type Lookup, lookupBusiness } from '@/lib/business';
import { colors, concentricRadius, radius, spacing, themedStyles } from '@/theme';

export type StatusDraft = { status?: SitterStatus; country: BusinessCountry; number: string; attest: boolean };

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

function Choice({ on, icon, title, body, onPress, testID }: { on: boolean; icon: IconName; title: string; body: string; onPress: () => void; testID: string }) {
  return (
    <Tappable accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={onPress} style={[styles.choice, on ? styles.choiceOn : null]} testID={testID}>
      <View style={[styles.choiceIcon, on ? styles.choiceIconOn : null]}>
        <Icon name={icon} size={18} color={on ? 'textInverse' : 'primary'} />
      </View>
      <View style={styles.flex}>
        <Text variant="bodyStrong">{title}</Text>
        <Text variant="caption" color="textMuted">
          {body}
        </Text>
      </View>
    </Tappable>
  );
}

function Check({ on, label, onPress, testID }: { on: boolean; label: string; onPress: () => void; testID: string }) {
  return (
    <Tappable accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={onPress} style={styles.row} testID={testID}>
      <View style={[styles.check, on ? styles.checkOn : null]}>{on ? <Icon name="check" size={14} color="textInverse" /> : null}</View>
      <Text variant="callout" style={[styles.flex, styles.bold]}>
        {label}
      </Text>
    </Tappable>
  );
}

/** What the register answered, under the number. */
function LookupCard({ lookup }: { lookup: ReturnType<typeof useBusinessLookup> }) {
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
      <View style={[styles.result, styles.resultOk]} testID="business-found">
        <Icon name="check-circle" size={18} color="primary" />
        <View style={styles.flex}>
          <Text variant="bodyStrong">Entreprise trouvée · active</Text>
          <Text variant="caption" color="textMuted">
            {[lookup.name, lookup.city].filter(Boolean).join(' · ')}
          </Text>
        </View>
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
    <View style={[styles.result, bad ? styles.resultBad : null]} testID={bad ? 'business-not-found' : 'business-later'}>
      <Icon name={bad ? 'alert-circle' : 'clock'} size={18} color={bad ? 'danger' : 'textMuted'} />
      <Text variant="caption" color={bad ? 'danger' : 'textMuted'} style={styles.flex}>
        {text}
      </Text>
    </View>
  );
}

/**
 * « Votre statut » (founder's decisions of 29/12/2026, approved mock-up): particulier or professionnel. A
 * professionnel gives a SIRET (France) or an IDE (Switzerland), looked up in the official register while typing;
 * the badge « Professionnel vérifié » comes once the server has checked it under the Pet Sitter's name. Texts
 * ⚠️ à valider by a lawyer.
 */
export function StatusStep({ draft, onChange, lookup }: { draft: StatusDraft; onChange: (d: StatusDraft) => void; lookup: ReturnType<typeof useBusinessLookup> }) {
  const set = (patch: Partial<StatusDraft>) => onChange({ ...draft, ...patch });
  const pro = draft.status === 'professional';
  const digits = businessNumber(draft.country, draft.number);
  const complete = draft.country === 'FR' ? digits.length === 14 : digits.length === 9;
  const formatError = complete && !isValidBusinessNumber(draft.country, digits) ? (draft.country === 'FR' ? 'Numéro SIRET invalide' : 'Numéro IDE invalide') : undefined;
  return (
    <View style={styles.gap}>
      <RevealTarget id="status">
        <View style={styles.gap}>
          <Choice
            on={draft.status === 'individual'}
            icon="home"
            title="Particulier"
            body="Je garde des animaux de temps en temps"
            onPress={() => set({ status: 'individual', attest: false })}
            testID="sitter-status-individual"
          />
          <Choice
            on={pro}
            icon="briefcase"
            title="Professionnel"
            body="J’ai une entreprise (SIRET ou IDE)"
            onPress={() => set({ status: 'professional', attest: false })}
            testID="sitter-status-professional"
          />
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
      {pro ? (
        <RevealTarget id="business">
          <View style={styles.gap}>
            <View style={styles.countries}>
              {(['FR', 'CH'] as const).map((c) => (
                <Tappable
                  key={c}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: draft.country === c }}
                  onPress={() => set({ country: c, number: '' })}
                  style={[styles.country, draft.country === c ? styles.countryOn : null]}
                  testID={`sitter-business-${c.toLowerCase()}`}
                >
                  <Text variant="label" color={draft.country === c ? 'textInverse' : 'text'}>
                    {c === 'FR' ? 'France · SIRET' : 'Suisse · IDE'}
                  </Text>
                </Tappable>
              ))}
            </View>
            <Input
              label={draft.country === 'FR' ? 'Numéro SIRET' : 'Numéro IDE'}
              required
              value={formatBusinessNumber(draft.country, draft.number)}
              onChangeText={(v) => set({ number: businessNumber(draft.country, v).slice(0, draft.country === 'FR' ? 14 : 9) })}
              placeholder={draft.country === 'FR' ? '123 456 789 00012' : 'CHE-123.456.789'}
              keyboardType="number-pad"
              autoComplete="off"
              helper={draft.country === 'FR' ? 'Les 14 chiffres de votre établissement.' : 'Votre numéro d’identification des entreprises (CHE-…).'}
              error={formatError}
              testID="sitter-business-number"
            />
            <LookupCard lookup={formatError ? undefined : lookup} />
            <View style={styles.note}>
              <Text variant="callout">
                Les propriétaires verront le badge <Text variant="callout" style={styles.bold}>« Professionnel vérifié »</Text> sur votre profil une fois votre entreprise vérifiée à votre nom. Vous restez responsable de vos obligations de professionnel (assurance, déclarations, facturation).
              </Text>
            </View>
          </View>
        </RevealTarget>
      ) : null}
      {draft.status ? (
        <RevealTarget id="statusAttest">
          <Check
            on={draft.attest}
            label={pro ? 'J’atteste que ces informations sont exactes.' : 'J’atteste agir en tant que particulier et j’ai lu ces informations.'}
            onPress={() => set({ attest: !draft.attest })}
            testID="sitter-status-attest"
          />
        </RevealTarget>
      ) : null}
    </View>
  );
}

const styles = themedStyles(() => ({
  gap: { gap: spacing.sm + 2 },
  flex: { flex: 1 },
  bold: { fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    padding: spacing.md,
    borderRadius: concentricRadius(radius.lg, spacing.md),
    borderWidth: 1.5,
    borderColor: colors.fieldBorder,
    backgroundColor: colors.surface,
  },
  choiceOn: { borderColor: colors.selectedBorder, backgroundColor: colors.brandSurface },
  choiceIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brandSurface },
  choiceIconOn: { backgroundColor: colors.primary },
  note: {
    padding: spacing.sm + 4,
    borderRadius: concentricRadius(radius.lg, spacing.md),
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  countries: { flexDirection: 'row', gap: spacing.sm },
  check: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: colors.primary },
  country: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs + 3, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.fieldBorder, backgroundColor: colors.surface },
  countryOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm + 2,
    borderRadius: concentricRadius(radius.lg, spacing.md),
    backgroundColor: colors.background,
  },
  resultOk: { backgroundColor: colors.brandSurface, borderWidth: 1, borderColor: colors.selectedBorder },
  resultBad: { borderWidth: 1, borderColor: colors.danger },
}));

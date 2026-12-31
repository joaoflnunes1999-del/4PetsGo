import { StyleSheet, View } from 'react-native';

import { Badge, Text } from '@/components/ui';
import { ProBadge } from '@/components/pro/ProBadge';
import type { SitterProfile } from '@/domain/types';
import { useT } from '@/i18n';
import { verifiedLevel } from '@/features/documents/documents';
import { levelFor } from '@/features/levels/levels';
import { isProActive } from '@/features/pro/pro';
import { toIsoDay } from '@/lib/dates';
import { colors, concentricRadius, radius, spacing, themedStyles } from '@/theme';

/**
 * Earned and paid signs, kept apart (founder's decision of 03/12/2026): « Top Pet Sitter » is earned (Master
 * level), « Pro » is the subscription, « En avant » marks the limited Pro places at the top of a search list.
 */
export function SitterBadges({
  sitter,
  featured,
}: {
  sitter: Pick<SitterProfile, 'id' | 'pawPoints' | 'proUntil' | 'freeTrials' | 'businessVerifiedAt' | 'documentsVerifiedUntil'>;
  featured?: boolean;
}) {
  const pro = isProActive(sitter.proUntil);
  const top = levelFor(sitter.pawPoints).id === 'master';
  // Earned too: the Pet Sitter has offered a trial night (« Nuit d'essai », founder's decision of 06/12/2026).
  const trial = (sitter.freeTrials ?? 0) > 0;
  // « Entreprise vérifiée » (29/12/2026, renamed 31/12/2026): a SIRET or IDE found active in the register under this Pet Sitter's name.
  // « Professionnel vérifié » (B2, 31/12/2026) once the insurance and the qualification are validated and valid too.
  const verified = verifiedLevel(sitter, toIsoDay(new Date()));
  if (!pro && !top && !featured && !trial && !verified) return null;
  return (
    <View style={styles.row}>
      {featured ? <Badge label="En avant" tone="accent" icon="trending-up" /> : null}
      {pro ? (
        <View testID={`pro-badge-${sitter.id}`}>
          <ProBadge />
        </View>
      ) : null}
      {verified ? (
        <View testID={`business-badge-${sitter.id}`}>
          <Badge label={verified === 'professional' ? 'Professionnel vérifié' : 'Entreprise vérifiée'} tone="success" icon={verified === 'professional' ? 'shield' : 'briefcase'} />
        </View>
      ) : null}
      {top ? <Badge label="Top Pet Sitter" tone="accent" icon="award" /> : null}
      {trial ? (
        <View testID={`free-trial-badge-${sitter.id}`}>
          <Badge label="Nuit d’essai offerte" tone="success" icon="weather-night" />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, alignItems: 'center' },
});

type StatusOf = Pick<SitterProfile, 'id' | 'sitterStatus' | 'businessVerifiedAt'>;
/** Pet Sitters who never chose are « Particulier » (29/12/2026). */
const isProfessional = (s: StatusOf) => s.sitterStatus === 'professional';

/**
 * « Particulier » or « Professionnel », everywhere the Owner decides (legal review of 31/12/2026, mock-up approved):
 * public profile and proposals. Who the Owner contracts with must be known before paying.
 */
export function StatusChip({ sitter }: { sitter: StatusOf }) {
  const pro = isProfessional(sitter);
  return (
    <View testID={`status-chip-${sitter.id}`}>
      <Badge label={pro ? 'Professionnel' : 'Particulier'} tone="muted" icon={pro ? 'award' : 'user'} />
    </View>
  );
}

/** Just above « Payer »: what the status means for the contract. ⚠️ Text to be checked by a lawyer. */
export function StatusNotice({ sitter }: { sitter: StatusOf & Pick<SitterProfile, 'firstName'> }) {
  const pro = isProfessional(sitter);
  const t = useT();
  const who = pro
    ? sitter.businessVerifiedAt
      ? t('{0} agit comme professionnel (entreprise vérifiée).')
      : t('{0} agit comme professionnel.')
    : t('{0} agit comme particulier.');
  return (
    <View style={noticeStyles.box} testID="pay-status-notice">
      <Text variant="callout">
        <Text variant="callout" style={noticeStyles.bold} raw>
          {who.replace('{0}', sitter.firstName)}
        </Text>{' '}
        {pro
          ? 'La garde est une prestation de son entreprise.'
          : 'La garde est un contrat entre particuliers, occasionnel, en dehors de toute activité professionnelle.'}
      </Text>
    </View>
  );
}

const noticeStyles = themedStyles(() => ({
  box: { padding: spacing.sm + 2, borderRadius: concentricRadius(radius.lg, spacing.md), backgroundColor: colors.surfaceMuted },
  bold: { fontWeight: '700' },
}));

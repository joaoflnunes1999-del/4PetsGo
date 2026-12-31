import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Sheet, Text } from '@/components/ui';
import type { LevelId } from '@/domain/types';
import { LEVELS, pawBreakdown, QUALITY_POINTS, type PawLedgerLine } from '@/features/levels/levels';
import { useT } from '@/i18n';
import { fetchPawLedger } from '@/lib/remote';
import { useAppStore } from '@/store/useAppStore';
import { SITTER_COMMISSION_RATE } from '@/features/pricing/config';
import { colors, concentricRadius, layout, radius, spacing, themedStyles } from '@/theme';

import { LevelIcon } from './LevelIcon';
import { PawCoin } from './PawCoin';

const pct = (id: LevelId) => `${Math.round(SITTER_COMMISSION_RATE[id] * 100)} %`;

/** Advantages of each level, derived from the pricing config (no hard-coded numbers). */
function advantages(id: LevelId): string[] {
  switch (id) {
    case 'beginner':
      return [`Commission 4PetsGo : ${pct(id)}`, 'Mise en avant « Nouveau » sur vos 2 premières missions'];
    case 'master':
      return [`Commission la plus basse : ${pct(id)}`, 'Le niveau le plus valorisé de la communauté 4PetsGo'];
    default:
      return [`Commission 4PetsGo réduite à ${pct(id)}`];
  }
}

const signed = (n: number) => (n > 0 ? `+${n.toLocaleString('fr-FR')}` : n < 0 ? `−${Math.abs(n).toLocaleString('fr-FR')}` : '0');

/**
 * Where the Pet Sitter's Paw Points come from (B9, approved mock-up of 31/12/2026): missions, quality (reviews and
 * liked reports) and cancellations, with the rules. Read from the server's ledger with a real account; in the
 * demo, everything is missions.
 */
function PointsBreakdown({ pawPoints }: { pawPoints: number }) {
  const t = useT();
  const uid = useAppStore((s) => s.sync?.uid);
  const [ledger, setLedger] = useState<PawLedgerLine[]>([]);
  useEffect(() => {
    if (!uid) return;
    let live = true;
    fetchPawLedger(uid).then((l) => live && setLedger(l), () => undefined);
    return () => {
      live = false;
    };
  }, [uid]);
  const b = pawBreakdown(pawPoints, ledger);
  const q = QUALITY_POINTS;
  return (
    <View style={styles.points} testID="paw-breakdown">
      <Text variant="bodyStrong">{t('{0} Paw Points').replace('{0}', pawPoints.toLocaleString('fr-FR'))}</Text>
      <Line label="Missions" value={b.missions.toLocaleString('fr-FR')} testID="paw-missions" />
      <Line label="Qualité · avis et bilans" value={signed(b.quality)} testID="paw-quality" />
      <Line label="Annulations" value={signed(b.cancellations)} danger={b.cancellations < 0} testID="paw-cancellations" />
      <View style={styles.rules}>
        <Text variant="caption" color="textMuted">
          {[q.review5, q.review4, -q.reviewLow, q.reportLiked, -q.cancel, -q.cancelLate, q.perMissionCap].reduce<string>(
            (text, n, i) => text.replace(`{${i}}`, String(n)),
            t('Avis 5★ +{0} · 4★ +{1} · 1–2★ −{2} · bilan aimé par le propriétaire +{3} · annulation −{4} (−{5} à moins de 48 h) · {6} points de qualité au plus par mission.'),
          )}
        </Text>
      </View>
    </View>
  );
}

function Line({ label, value, danger, testID }: { label: string; value: string; danger?: boolean; testID?: string }) {
  return (
    <View style={styles.line} testID={testID}>
      <Text variant="callout">{label}</Text>
      <Text variant="bodyStrong" color={danger ? 'danger' : 'text'}>
        {value}
      </Text>
    </View>
  );
}

export function LevelsInfoSheet({ visible, onClose, current, pawPoints }: { visible: boolean; onClose: () => void; current: LevelId; pawPoints?: number }) {
  return (
    <Sheet visible={visible} onClose={onClose} title="Les niveaux 4PetsGo">
      <ScrollView style={styles.scroll} contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
        {pawPoints !== undefined && visible ? <PointsBreakdown pawPoints={pawPoints} /> : null}
        <View style={styles.intro}>
          <PawCoin size={20} />
          <Text variant="caption" color="textMuted" style={styles.flex}>
            Gagnez des Paw Points à chaque mission terminée, et grâce à la qualité de vos gardes. Plus votre niveau monte, plus vos avantages augmentent.
          </Text>
        </View>
        {LEVELS.map((l) => {
          const isCurrent = l.id === current;
          return (
            <View key={l.id} style={[styles.row, isCurrent ? styles.current : null]} testID={`level-info-${l.id}`}>
              <LevelIcon level={l.id} size={44} />
              <View style={styles.flex}>
                <Text variant="bodyStrong">
                  Niveau {l.rank} · {l.name}
                  {isCurrent ? '  (votre niveau)' : ''}
                </Text>
                <Text variant="caption" color="textMuted">
                  {l.minPoints === 0 ? 'Dès l’inscription' : `Dès ${l.minPoints.toLocaleString('fr-FR')} Paw Points`}
                </Text>
                {advantages(l.id).map((a) => (
                  <Text key={a} variant="caption">
                    • {a}
                  </Text>
                ))}
              </View>
            </View>
          );
        })}
      </ScrollView>
    </Sheet>
  );
}

const styles = themedStyles(() => ({
  scroll: { maxHeight: 520 },
  list: { gap: spacing.sm, paddingBottom: spacing.sm },
  intro: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: concentricRadius(radius.xl, layout.screenPadding),
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  current: { borderColor: colors.brand, backgroundColor: colors.brandTint },
  points: {
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: concentricRadius(radius.xl, layout.screenPadding),
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rules: {
    marginTop: spacing.xs,
    padding: spacing.sm,
    borderRadius: concentricRadius(concentricRadius(radius.xl, layout.screenPadding), spacing.md),
    backgroundColor: colors.surfaceMuted,
  },
  flex: { flex: 1, gap: spacing.xxs },
}));

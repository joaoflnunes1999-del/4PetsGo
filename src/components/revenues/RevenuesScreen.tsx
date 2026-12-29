import { useState } from 'react';
import { Platform, Share, View } from 'react-native';

import { ProBadge } from '@/components/pro/ProBadge';
import { ProLocked } from '@/components/pro/ProLocked';
import { useWalletLines } from '@/components/wallet/useWalletLines';
import { Button, Card, Chip, EmptyState, Screen, Text } from '@/components/ui';
import type { Currency } from '@/domain/types';
import { formatMoney } from '@/features/pricing/pricing';
import { isProActive } from '@/features/pro/pro';
import { monthsOf, revenuesCsv, yearTotals, yearsOf } from '@/features/wallet/revenues';
import { useT } from '@/i18n';
import { useAppStore } from '@/store/useAppStore';
import { colors, radius, spacing, themedStyles } from '@/theme';

const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const PERKS = ['Vos revenus par mois et par année', 'Ce qui vous attend sur les missions à venir', 'Un fichier pour votre comptable, en un geste'];

/** Saves the CSV: a download on the web, the share sheet on the phone. */
async function exportCsv(csv: string, year: number) {
  if (Platform.OS === 'web') {
    // BOM so that Excel reads the accents right.
    const url = URL.createObjectURL(new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `4petsgo-revenus-${year}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  await Share.share({ message: csv, title: `4petsgo-revenus-${year}.csv` });
}

/**
 * « Mes revenus » (4PetsGo Pro, founder's decision of 03/12/2026): what the Pet Sitter earned per month and per
 * year, what is still to come on accepted missions, and a CSV for the accountant. Amounts after commission.
 */
export function RevenuesScreen({ asTab }: { asTab?: boolean }) {
  const frame = asTab ? { hero: { title: 'Mes revenus', right: <ProBadge /> } } : { back: true, title: 'Mes revenus', headerRight: <ProBadge /> };
  const t = useT();
  const sitter = useAppStore((s) => s.mySitter);
  const lines = useWalletLines();
  const years = yearsOf(lines);
  const thisYear = new Date().getFullYear();
  const [chosen, setYear] = useState<number>();
  const year = chosen ?? (years.includes(thisYear) ? thisYear : (years[0] ?? thisYear));
  const totals = yearTotals(lines, year);
  const [cur, setCur] = useState<Currency>();
  const currency = totals.find((x) => x.currency === cur)?.currency ?? totals[0]?.currency;
  const [done, setDone] = useState(false);

  if (!sitter) {
    return (
      <Screen {...frame}>
        <EmptyState icon="trending-up" title="Mes revenus" body="Réservé aux Pet Sitters." />
      </Screen>
    );
  }
  if (!isProActive(sitter.proUntil)) {
    return (
      <Screen {...frame}>
        <ProLocked title="Mes revenus avec 4PetsGo Plus" perks={PERKS} testID="revenues-locked" />
      </Screen>
    );
  }
  if (!lines.length) {
    return (
      <Screen {...frame}>
        <EmptyState icon="trending-up" title="Pas encore de revenus" body="Vos revenus apparaîtront ici dès votre première mission acceptée." />
      </Screen>
    );
  }
  const months = currency ? monthsOf(lines, year, currency) : [];
  const top = Math.max(1, ...months.map((m) => m.earnedCents + m.upcomingCents));

  return (
    <Screen {...frame}>
      <View style={styles.stack} testID="revenues">
        <View style={styles.chips}>
          {years.map((y) => (
            <Chip key={y} label={String(y)} selected={y === year} onPress={() => setYear(y)} testID={`revenues-year-${y}`} />
          ))}
        </View>
        {totals.map((x) => (
          <Card key={x.currency} style={styles.card} testID={`revenues-total-${x.currency}`}>
            <Text variant="label" color="textMuted">
              {`Reçu en ${year}`}
            </Text>
            <Text variant="displayL" raw testID={`revenues-earned-${x.currency}`}>
              {formatMoney(x.earnedCents, x.currency)}
            </Text>
            <View style={styles.row}>
              <Text variant="callout" color="textMuted" style={styles.flex}>
                À venir (missions acceptées)
              </Text>
              <Text variant="bodyStrong" raw testID={`revenues-upcoming-${x.currency}`}>
                {formatMoney(x.upcomingCents, x.currency)}
              </Text>
            </View>
            <View style={styles.row}>
              <Text variant="callout" color="textMuted" style={styles.flex}>
                Prévision de l’année
              </Text>
              <Text variant="bodyStrong" raw>
                {formatMoney(x.earnedCents + x.upcomingCents, x.currency)}
              </Text>
            </View>
            <Text variant="caption" color="textMuted">
              {x.missions === 1 ? '1 mission' : `${x.missions} missions`}
            </Text>
          </Card>
        ))}
        {currency ? (
          <Card style={styles.card} testID="revenues-months">
            <View style={styles.row}>
              <Text variant="title" style={styles.flex}>
                Mois par mois
              </Text>
              {totals.length > 1
                ? totals.map((x) => <Chip key={x.currency} label={x.currency} selected={x.currency === currency} onPress={() => setCur(x.currency)} />)
                : null}
            </View>
            <View style={styles.bars}>
              {months.map((m) => (
                <View key={m.month} style={styles.barCol}>
                  <View style={styles.barTrack}>
                    <View style={[styles.bar, styles.barUpcoming, { height: `${(m.upcomingCents / top) * 100}%` }]} />
                    <View style={[styles.bar, { height: `${(m.earnedCents / top) * 100}%` }]} />
                  </View>
                  {/* First letter of the month in the member's language (a full name does not fit 12 columns). */}
                  <Text variant="caption" color="textMuted" raw numberOfLines={1}>
                    {t(MONTHS[m.month - 1]).charAt(0).toUpperCase()}
                  </Text>
                </View>
              ))}
            </View>
            <View style={styles.legend}>
              <View style={[styles.dot, styles.dotEarned]} />
              <Text variant="caption" color="textMuted">
                Reçu
              </Text>
              <View style={[styles.dot, styles.dotUpcoming]} />
              <Text variant="caption" color="textMuted">
                À venir
              </Text>
            </View>
          </Card>
        ) : null}
        <Card style={styles.card}>
          <Text variant="title">Pour votre comptable</Text>
          <Text variant="caption" color="textMuted">
            Une ligne par mission de l’année : date, identifiant, service, client, montant reçu (commission déduite) et statut.
          </Text>
          <Button
            label={`Exporter ${year} (CSV)`}
            variant="secondary"
            icon="download"
            onPress={async () => {
              await exportCsv(revenuesCsv(lines, year, t), year);
              setDone(true);
            }}
            testID="revenues-export"
          />
          {done ? (
            <Text variant="callout" color="success" testID="revenues-exported">
              Fichier prêt.
            </Text>
          ) : null}
        </Card>
        <Text variant="caption" color="textMuted">
          Montants reçus après commission, datés du premier jour de chaque mission. Ce résumé ne remplace pas vos déclarations.
        </Text>
      </View>
    </Screen>
  );
}

const styles = themedStyles(() => ({
  stack: { gap: spacing.md },
  card: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.xxs, height: 140 },
  barCol: { flex: 1, alignItems: 'center', gap: spacing.xxs },
  barTrack: { width: '70%', height: 116, justifyContent: 'flex-end', borderRadius: radius.sm, overflow: 'hidden', backgroundColor: colors.groupedBackground },
  bar: { width: '100%', backgroundColor: colors.primary },
  barUpcoming: { backgroundColor: colors.border },
  legend: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  dot: { width: 10, height: 10, borderRadius: radius.pill },
  dotEarned: { backgroundColor: colors.primary },
  dotUpcoming: { backgroundColor: colors.border, marginLeft: spacing.sm },
}));

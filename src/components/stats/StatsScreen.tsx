import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';

import { Button, Card, Chip, EmptyState, Icon, Screen, Skeleton, Text, type IconName } from '@/components/ui';
import { currencyFor, formatMoney, SERVICE_LABELS } from '@/features/pricing/pricing';
import { getCity } from '@/features/sitters/cities';
import {
  CRITERIA,
  demoSitterStats,
  formatDuration,
  funnel,
  monthlyEarnings,
  rate,
  STATS_PERIODS,
  statTips,
  trend,
  type SitterStats,
  type StatsPeriod,
} from '@/features/stats/sitterStats';
import type { Currency } from '@/domain/types';
import { isProActive } from '@/features/pro/pro';
import { ProSection } from '@/components/pro/ProSection';
import { fetchSitterStats } from '@/lib/remote';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useAppStore } from '@/store/useAppStore';
import { colors, radius, spacing, typography, themedStyles } from '@/theme';

const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

/**
 * Pet Sitter statistics (founder's request, 03/12/2026): how many searches they appeared in, how many profile
 * visits and requests followed, how fast they answer, their price against their area, their ratings, their
 * earnings, and what to do better. Counts only: who saw them is never shown.
 */
/** The statistics last read in this session, by account and period (shown at once when the screen opens again). */
const lastStats = new Map<string, SitterStats>();

export function StatsScreen({ asTab }: { asTab?: boolean }) {
  // A tab of the floating island (`asTab`), or a pushed screen (/stats, from the Pro page on a phone).
  const frame = asTab ? { hero: { title: 'Statistiques' } } : { back: true, title: 'Mes statistiques' };
  const role = useAppStore((s) => s.role);
  const sitter = useAppStore((s) => s.mySitter);
  const uid = useAppStore((s) => s.sync?.uid);
  const live = isSupabaseConfigured && !!uid;
  // 4PetsGo Pro (03/12/2026): free Pet Sitters see the 7-day funnel; 30 and 90 days and the rest come with Pro.
  const pro = isProActive(sitter?.proUntil);
  const [chosen, setDays] = useState<StatsPeriod>(30);
  const days: StatsPeriod = pro ? chosen : 7;
  // The subscription is bought on the web for now (iPhone: Apple In-App Purchase, next block).
  const canBuy = Platform.OS === 'web';
  const [result, setResult] = useState<{ days: StatsPeriod; stats?: SitterStats; error?: string }>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!live) return;
    let alive = true;
    fetchSitterStats(days)
      .then((stats) => {
        lastStats.set(`${uid}:${days}`, stats);
        if (alive) setResult({ days, stats });
      })
      .catch((e: Error) => alive && setResult({ days, error: e.message }));
    return () => {
      alive = false;
    };
  }, [live, uid, days, attempt]);

  if (role !== 'sitter' || !sitter) {
    return (
      <Screen {...frame}>
        <EmptyState icon="bar-chart-2" title="Statistiques" body="Les statistiques sont réservées aux Pet Sitters." />
      </Screen>
    );
  }

  // The figures last shown for this period stay on screen while they are read again (no placeholder at each visit).
  const stats = live ? ((result?.days === days ? result.stats : undefined) ?? lastStats.get(`${uid}:${days}`)) : demoSitterStats(days, currencyFor(getCity(sitter.cityId).country), new Date(), pro);
  const error = live && result?.days === days ? result.error : undefined;

  // Pull to refresh (founder's request of 08/12/2026): reads the statistics again.
  const reload = async () => {
    if (!live) return;
    try {
      const fresh = await fetchSitterStats(days);
      lastStats.set(`${uid}:${days}`, fresh);
      setResult({ days, stats: fresh });
    } catch (e) {
      setResult({ days, error: (e as Error).message });
    }
  };

  return (
    <Screen {...frame} onRefresh={reload}>
      <View style={styles.periods}>
        {STATS_PERIODS.filter((p) => pro || p === 7 || canBuy).map((p) =>
          pro || p === 7 ? (
            <Chip key={p} label={`${p} jours`} selected={p === days} onPress={() => setDays(p)} testID={`stats-period-${p}`} />
          ) : (
            <Chip key={p} label={`${p} jours`} icon="lock" onPress={() => router.push('/pro')} testID={`stats-period-${p}`} />
          ),
        )}
      </View>
      {!live ? (
        <Text variant="caption" color="textMuted">
          Exemple de démonstration : vos vrais chiffres s’affichent avec votre compte.
        </Text>
      ) : null}
      {error ? (
        <Card style={styles.card}>
          <Text variant="callout" color="danger">
            {error}
          </Text>
          <Button label="Réessayer" variant="secondary" onPress={() => setAttempt((n) => n + 1)} />
        </Card>
      ) : !stats ? (
        <StatsSkeleton />
      ) : (
        <StatsBody
          stats={stats}
          pro={pro}
          canBuy={canBuy}
          tips={statTips(stats, { photoUri: sitter.photoUri, bio: sitter.bio, servicesCount: sitter.services.length })}
        />
      )}
    </Screen>
  );
}

function StatsSkeleton() {
  return (
    <View style={styles.stack} testID="stats-loading">
      {[180, 120, 140].map((h, i) => (
        <Skeleton key={i} height={h} style={styles.skeleton} />
      ))}
    </View>
  );
}

function Trend({ now, before }: { now: number; before: number }) {
  const t = trend(now, before);
  if (t === undefined || t === 0) return null;
  const up = t > 0;
  return (
    <View style={[styles.trend, { backgroundColor: up ? colors.successSoft : colors.surfaceMuted }]}>
      <Icon name={up ? 'trending-up' : 'trending-down'} size={12} color={up ? 'success' : 'textMuted'} />
      <Text variant="caption" color={up ? 'success' : 'textMuted'} raw>
        {`${up ? '+' : ''}${t} %`}
      </Text>
    </View>
  );
}

const PRO_STATS = [
  '30 et 90 jours, comparés à la période d’avant',
  'Taux et temps de réponse',
  'Votre prix face à votre zone',
  'La demande dans votre zone',
  'Avis, clients fidèles et revenus',
  'Conseils pour recevoir plus de demandes',
];

/** Free Pet Sitter: the funnel totals, then what Pro adds. */
function FreeStats({ stats, canBuy }: { stats: SitterStats; canBuy: boolean }) {
  const steps = funnel(stats);
  const top = Math.max(1, ...steps.map((s) => s.value));
  return (
    <View style={styles.stack}>
      <Card style={styles.card} testID="stats-funnel">
        <Text variant="title">Vos 7 derniers jours</Text>
        {steps.map((s) => (
          <View key={s.key} style={styles.step} testID={`stats-${s.key}`}>
            <View style={styles.stepHead}>
              <Text variant="callout" style={styles.flex}>
                {s.label}
              </Text>
              <Text variant="title" raw>
                {String(s.value)}
              </Text>
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${Math.max(2, (s.value / top) * 100)}%` }]} />
            </View>
          </View>
        ))}
        <Text variant="caption" color="textMuted">
          Chaque membre compte une fois par jour. Vous ne voyez jamais qui a consulté votre profil.
        </Text>
      </Card>
      <Card style={styles.card} testID="stats-locked">
        <View style={styles.stepHead}>
          <Icon name="lock" size={18} color="primary" />
          <Text variant="title" style={styles.flex}>
            Statistiques complètes avec 4PetsGo Plus
          </Text>
        </View>
        {PRO_STATS.map((line) => (
          <View key={line} style={styles.stepHead}>
            <Icon name="check" size={16} color="success" />
            <Text variant="callout" style={styles.flex}>
              {line}
            </Text>
          </View>
        ))}
        {canBuy ? <Button label="Découvrir 4PetsGo Plus" icon="check-decagram" onPress={() => router.push('/pro')} testID="stats-pro-cta" /> : null}
      </Card>
    </View>
  );
}

function StatsBody({ stats, tips, pro, canBuy }: { stats: SitterStats; tips: ReturnType<typeof statTips>; pro: boolean; canBuy: boolean }) {
  if (!pro) return <FreeStats stats={stats} canBuy={canBuy} />;
  const steps = funnel(stats);
  const top = Math.max(1, ...steps.map((s) => s.value));
  const before: Record<string, number> = { impressions: stats.impressionsBefore, profileViews: stats.profileViewsBefore, requests: stats.requestsBefore };
  const answerRate = rate(stats.answered, stats.requests);
  const acceptRate = rate(stats.agreed, stats.requests);
  const months = monthlyEarnings(stats);
  const monthTop = Math.max(1, ...months.map((m) => m.cents));
  const currency = (months[0]?.currency || stats.prices[0]?.currency || 'EUR') as Currency;
  const earned = months.reduce((a, m) => a + m.cents, 0);

  return (
    <View style={styles.stack}>

      <Card style={styles.card} testID="stats-funnel">
        <Text variant="title">De la recherche à la mission</Text>
        {steps.map((s) => (
          <View key={s.key} style={styles.step} testID={`stats-${s.key}`}>
            <View style={styles.stepHead}>
              <Text variant="callout" style={styles.flex}>
                {s.label}
              </Text>
              {before[s.key] !== undefined ? <Trend now={s.value} before={before[s.key]} /> : null}
              <Text variant="title" raw>
                {String(s.value)}
              </Text>
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${Math.max(2, (s.value / top) * 100)}%` }]} />
            </View>
            {s.rate !== undefined ? (
              <Text variant="caption" color="textMuted">
                {`${s.rate} % de l’étape précédente`}
              </Text>
            ) : null}
          </View>
        ))}
        <Text variant="caption" color="textMuted">
          Chaque membre compte une fois par jour. Vous ne voyez jamais qui a consulté votre profil.
        </Text>
      </Card>

      <ProSection testID="stats-pro-section" title="Statistiques avancées">
      {tips.length ? (
        <Card style={styles.card} testID="stats-tips">
          <View style={styles.stepHead}>
            <Text variant="title" style={styles.flex}>
              Pour recevoir plus de demandes
            </Text>
          </View>
          {tips.map((t) => (
            <View key={t.id} style={styles.tip} testID={`stats-tip-${t.id}`}>
              <View style={styles.tipIcon}>
                <Icon name={t.icon as IconName} size={18} color="primary" />
              </View>
              <View style={styles.flex}>
                <Text variant="callout" style={styles.bold}>
                  {t.title}
                </Text>
                <Text variant="caption" color="textMuted">
                  {t.body}
                </Text>
              </View>
            </View>
          ))}
        </Card>
      ) : null}

      {stats.areaRequests !== null ? (
        <Card style={styles.card} testID="stats-area">
          <View style={styles.stepHead}>
            <Icon name="map-pin" size={18} color="primary" />
            <Text variant="title" style={styles.flex}>
              Demande dans votre zone
            </Text>
            <Text variant="title" raw>
              {String(stats.areaRequests)}
            </Text>
          </View>
          <Text variant="caption" color="textMuted">
            Demandes envoyées à d’autres Pet Sitters à moins de 25 km, ces 7 derniers jours. Gardez votre agenda à jour pour les recevoir.
          </Text>
        </Card>
      ) : null}

      <View style={styles.stepHead}>
        <Text variant="title" style={styles.flex}>
          Vos réponses
        </Text>
      </View>
      <View style={styles.tiles}>
        <Tile icon="corner-up-left" label="Taux de réponse" value={answerRate === undefined ? '—' : `${answerRate} %`} testID="stats-answer-rate" />
        <Tile icon="clock" label="Temps de réponse" value={stats.medianAnswerMinutes === null ? '—' : formatDuration(stats.medianAnswerMinutes)} testID="stats-answer-time" />
        <Tile icon="check-circle" label="Demandes acceptées" value={acceptRate === undefined ? '—' : `${acceptRate} %`} testID="stats-accept-rate" />
      </View>

      {stats.prices.length ? (
        <Card style={styles.card} testID="stats-prices">
          <View style={styles.stepHead}>
            <Text variant="title" style={styles.flex}>
              Votre prix et votre zone
            </Text>
          </View>
          <Text variant="caption" color="textMuted">
            Par jour et par animal, missions des 6 derniers mois, dans un rayon de 25 km.
          </Text>
          {stats.prices.map((p) => (
            <View key={p.service} style={styles.priceRow}>
              <Text variant="callout" style={styles.bold}>
                {SERVICE_LABELS[p.service]}
              </Text>
              <View style={styles.priceLine}>
                <Text variant="callout" color="textMuted" style={styles.flex}>
                  Votre prix moyen
                </Text>
                <Text variant="callout" style={styles.bold} raw>
                  {formatMoney(p.mineCents, p.currency as Currency)}
                </Text>
              </View>
              <View style={styles.priceLine}>
                <Text variant="callout" color="textMuted" style={styles.flex}>
                  Moyenne de votre zone
                </Text>
                {p.areaCents ? (
                  <Text variant="callout" raw>
                    {formatMoney(p.areaCents, p.currency as Currency)}
                  </Text>
                ) : (
                  <Text variant="caption" color="textMuted">
                    Pas encore assez de missions
                  </Text>
                )}
              </View>
            </View>
          ))}
        </Card>
      ) : null}

      <Card style={styles.card} testID="stats-quality">
        <View style={styles.stepHead}>
          <Text variant="title" style={styles.flex}>
            Avis et fidélité
          </Text>
        </View>
        {stats.ratings.count ? (
          (['care', 'communication', 'punctuality', 'overall'] as const).map((k) =>
            stats.ratings[k] !== null ? (
              <View key={k} style={styles.priceLine}>
                <Text variant="callout" color="textMuted" style={styles.flex}>
                  {CRITERIA[k]}
                </Text>
                <Icon name="star-fill" size={16} color="accent" />
                <Text variant="callout" style={styles.bold} raw>
                  {stats.ratings[k]!.toFixed(1).replace('.', ',')}
                </Text>
              </View>
            ) : null,
          )
        ) : (
          <Text variant="callout" color="textMuted">
            Pas encore d’avis publié.
          </Text>
        )}
        <View style={styles.priceLine}>
          <Text variant="callout" color="textMuted" style={styles.flex}>
            Clients qui reviennent
          </Text>
          <Text variant="callout" style={styles.bold} raw>
            {`${stats.returningClients} / ${stats.clients}`}
          </Text>
        </View>
        {stats.cancelledByMe ? (
          <View style={styles.priceLine}>
            <Text variant="callout" color="danger" style={styles.flex}>
              Missions annulées par vous
            </Text>
            <Text variant="callout" color="danger" raw>
              {String(stats.cancelledByMe)}
            </Text>
          </View>
        ) : null}
      </Card>

      <Card style={styles.card} testID="stats-earnings">
        <View style={styles.stepHead}>
          <Text variant="title" style={styles.flex}>
            Revenus
          </Text>
          <Text variant="title" raw>
            {formatMoney(earned, currency)}
          </Text>
        </View>
        <Text variant="caption" color="textMuted">
          6 derniers mois, commission déduite, missions terminées.
        </Text>
        <View style={styles.chart}>
          {months.map((m) => (
            <View key={m.month} style={styles.bar}>
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { height: `${Math.max(3, (m.cents / monthTop) * 100)}%`, opacity: m.cents ? 1 : 0.25 }]} />
              </View>
              <Text variant="caption" color="textMuted">
                {MONTHS[Number(m.month.slice(5)) - 1]}
              </Text>
            </View>
          ))}
        </View>
        <Button label="Ouvrir mon portefeuille" variant="secondary" icon="credit-card" onPress={() => router.push('/missions')} />
      </Card>
      </ProSection>
    </View>
  );
}

function Tile({ icon, label, value, testID }: { icon: IconName; label: string; value: string; testID: string }) {
  return (
    <Card style={styles.tile} testID={testID}>
      <Icon name={icon} size={18} color="primary" />
      <Text variant="title">{value}</Text>
      <Text variant="caption" color="textMuted">
        {label}
      </Text>
    </Card>
  );
}

const styles = themedStyles(() => ({
  periods: { flexDirection: 'row', gap: spacing.sm },
  proBanner: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, alignSelf: 'flex-start', paddingVertical: spacing.xs, paddingHorizontal: spacing.md, borderRadius: radius.pill, backgroundColor: colors.accentSoft },
  stack: { gap: spacing.md },
  skeleton: { borderRadius: radius.lg },
  card: { gap: spacing.md },
  flex: { flex: 1 },
  bold: { fontWeight: typography.title.fontWeight },
  tip: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  tipIcon: { width: 36, height: 36, borderRadius: radius.pill, backgroundColor: colors.brandSurface, alignItems: 'center', justifyContent: 'center' },
  step: { gap: spacing.xs },
  stepHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  track: { height: 8, borderRadius: radius.pill, backgroundColor: colors.surfaceMuted, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill, backgroundColor: colors.primary },
  trend: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: radius.pill },
  tiles: { flexDirection: 'row', gap: spacing.sm },
  tile: { flex: 1, gap: spacing.xs },
  priceRow: { gap: spacing.xs },
  priceLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  chart: { flexDirection: 'row', gap: spacing.sm, height: 120, alignItems: 'flex-end' },
  bar: { flex: 1, alignItems: 'center', gap: spacing.xs, height: '100%' },
  barTrack: { flex: 1, width: '70%', justifyContent: 'flex-end' },
  barFill: { width: '100%', borderTopLeftRadius: radius.sm, borderTopRightRadius: radius.sm, backgroundColor: colors.primary },
}));

import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { GiftsSection } from '@/components/admin/GiftsSection';
import { Button, Card, Chip, EmptyState, Input, Screen, SkeletonLines, Text } from '@/components/ui';
import {
  accountingSheets,
  chartBars,
  compactAmount,
  funnelRows,
  monthLabel,
  mrrCents,
  percent,
  SERVICE_LABELS,
  lostShare,
  missionTotals,
  PERIODS,
  platformRevenue,
  type AdminDashboard,
  type AdminInsights,
  type AdminSeries,
  type MonthPoint,
  type FunnelStep,
  type MissionCounts,
  type ServiceKey,
} from '@/features/admin/admin';
import { formatMoney } from '@/features/pricing/pricing';
import { buildXlsx } from '@/features/admin/xlsx';
import { currentLanguage, tr } from '@/i18n';
import { adminStatus, enrollTotp, fetchAdminDashboard, fetchAdminInsights, fetchAdminSeries, fetchMissionLines, verifiedTotp, verifyTotp } from '@/lib/admin';
import { saveXlsx } from '@/lib/saveFile';
import { signOutRemote } from '@/lib/remote';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { useAppStore } from '@/store/useAppStore';
import { colors, radius, spacing, concentricRadius, themedStyles } from '@/theme';

const COUNTRY_FILTERS: (string | null)[] = [null, 'FR', 'CH', 'BE', 'PT', 'DE', 'ES', 'IT', 'NL', 'GB'];
const SERVICES: { key: ServiceKey; label: string }[] = [
  { key: 'boarding', label: 'Gardes' },
  { key: 'homeVisits', label: 'Visites' },
  { key: 'dogWalking', label: 'Promenades' },
];

type Gate = { step: 'loading' } | { step: 'denied' } | { step: 'enroll'; id: string; qr: string; secret: string } | { step: 'code'; factorId: string } | { step: 'ready' };

/** Admin? Second factor done, to verify, or to set up? */
async function gateFor(): Promise<{ step: Gate['step']; gate: Gate; error?: string }> {
  const s = await adminStatus();
  if (!s.admin) return { step: 'denied', gate: { step: 'denied' } };
  if (s.mfa) return { step: 'ready', gate: { step: 'ready' } };
  const factorId = await verifiedTotp();
  if (factorId) return { step: 'code', gate: { step: 'code', factorId } };
  const e = await enrollTotp();
  if ('error' in e) return { step: 'denied', gate: { step: 'denied' }, error: e.error };
  return { step: 'enroll', gate: { step: 'enroll', ...e } };
}

/**
 * Admin dashboard (founder's request of 04/12/2026): only for the admin account (private.admins on the server) and
 * after the second factor (TOTP code). Only totals, percentages and funnels: never a member's personal data.
 */
export default function AdminScreen() {
  const [gate, setGate] = useState<Gate>({ step: 'loading' });
  const [code, setCode] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const check = useCallback(async () => {
    const next = await gateFor();
    if (next.step === 'denied' && next.error) setError(next.error);
    setGate(next.gate);
  }, []);
  useEffect(() => {
    let alive = true;
    gateFor().then((next) => {
      if (!alive) return;
      if (next.error) setError(next.error);
      setGate(next.gate);
    });
    return () => {
      alive = false;
    };
  }, []);

  const signOut = async () => {
    await signOutRemote();
    useAppStore.getState().forgetAccount();
    router.replace('/welcome');
  };

  const submitCode = async (factorId: string) => {
    setBusy(true);
    setError(undefined);
    const err = await verifyTotp(factorId, code);
    setBusy(false);
    if (err) return setError(err);
    setCode('');
    await check();
  };

  if (gate.step === 'loading') {
    return (
      <Screen title="Admin">
        <SkeletonLines lines={6} />
      </Screen>
    );
  }
  if (gate.step === 'denied') {
    return (
      <Screen title="Admin" back>
        <EmptyState icon="lock" title="Accès réservé" body={error ?? 'Cet espace est réservé au compte administrateur de 4PetsGo.'}>
          <Button label="Retour à l’accueil" variant="secondary" onPress={() => router.replace('/')} testID="admin-denied-home" />
        </EmptyState>
      </Screen>
    );
  }
  if (gate.step === 'enroll' || gate.step === 'code') {
    const factorId = gate.step === 'enroll' ? gate.id : gate.factorId;
    return (
      <Screen title="Admin">
        <Card style={styles.mfa}>
          <Text variant="displayS">{gate.step === 'enroll' ? 'Activer la double authentification' : 'Code de vérification'}</Text>
          {gate.step === 'enroll' ? (
            <>
              <Text variant="callout" color="textMuted">
                Scannez ce code avec une application d’authentification (Google Authenticator, 1Password, Authy…), puis saisissez le code à 6
                chiffres qu’elle affiche. Il sera demandé à chaque connexion.
              </Text>
              <View style={styles.qrWrap}>
                <Image source={{ uri: gate.qr }} style={styles.qr} contentFit="contain" accessibilityLabel="Code QR de la double authentification" />
              </View>
              <Text variant="caption" color="textMuted">
                Ou saisissez cette clé à la main :
              </Text>
              <Text variant="bodyStrong" raw selectable testID="admin-mfa-secret">
                {gate.secret}
              </Text>
            </>
          ) : (
            <Text variant="callout" color="textMuted">
              Saisissez le code à 6 chiffres de votre application d’authentification.
            </Text>
          )}
          <Input
            label="Code à 6 chiffres"
            value={code}
            onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))}
            keyboardType="number-pad"
            maxLength={6}
            error={error}
            testID="admin-mfa-code"
          />
          <Button label="Valider" disabled={code.length !== 6} loading={busy} onPress={() => submitCode(factorId)} testID="admin-mfa-submit" />
          <Button label="Se déconnecter" variant="ghost" onPress={signOut} />
        </Card>
      </Screen>
    );
  }
  return <Dashboard onSignOut={signOut} />;
}

function Dashboard({ onSignOut }: { onSignOut: () => void }) {
  const bp = useBreakpoint();
  const [days, setDays] = useState<number | null>(30);
  const [country, setCountry] = useState<string | null>(null);
  const [data, setData] = useState<AdminDashboard>();
  const [series, setSeries] = useState<AdminSeries>();
  const [insights, setInsights] = useState<AdminInsights>();
  const [error, setError] = useState<string>();
  const [exporting, setExporting] = useState(false);
  const [exportNote, setExportNote] = useState<string>();

  const fetchAll = useCallback(
    () => Promise.all([fetchAdminDashboard(days, country), fetchAdminSeries(12, country), fetchAdminInsights(days, country)]),
    [days, country],
  );
  const apply = useCallback((res: Awaited<ReturnType<typeof fetchAll>>) => {
    const [d, ser, ins] = res;
    if (d.ok) setData(d.value);
    if (ser.ok) setSeries(ser.value);
    if (ins.ok) setInsights(ins.value);
    const failed = [d, ser, ins].find((r) => !r.ok);
    setError(failed && !failed.ok ? failed.error : undefined);
  }, []);
  const load = useCallback(async () => apply(await fetchAll()), [fetchAll, apply]);
  useEffect(() => {
    let alive = true;
    fetchAll().then((res) => alive && apply(res));
    return () => {
      alive = false;
    };
  }, [fetchAll, apply]);

  /** Accounting workbook: the last 12 months (summary, month by month, every mission, countries). */
  const exportExcel = async () => {
    if (!data || !series || !insights || exporting) return;
    setExporting(true);
    setExportNote(undefined);
    const from = `${series.months[0]?.month ?? new Date().toISOString().slice(0, 7)}-01`;
    const to = new Date().toISOString().slice(0, 10);
    const lines = await fetchMissionLines(from, to, country);
    if (!lines.ok) {
      setExporting(false);
      return setExportNote(lines.error);
    }
    const lang = currentLanguage();
    const sheets = accountingSheets({ dashboard: data, insights, series, missions: lines.value, from, to }, (fr) => tr(fr, lang));
    const ok = await saveXlsx(buildXlsx(sheets), `4petsgo-comptabilite-${to}${country ? `-${country}` : ''}.xlsx`);
    setExporting(false);
    setExportNote(ok ? undefined : tr('Le fichier n’a pas pu être créé. Réessayez.', lang));
  };

  const cols = bp === 'phone' ? 2 : 4;
  return (
    <Screen
      wide
      hero={{ title: 'Tableau de bord', subtitle: '4PetsGo · administration' }}
      footer={<Button label="Se déconnecter" variant="secondary" onPress={onSignOut} testID="admin-signout" />}>
      <View style={styles.chips}>
        {PERIODS.map((p) => (
          <Chip key={p.label} label={p.label} selected={days === p.days} onPress={() => setDays(p.days)} testID={`admin-period-${p.days ?? 'all'}`} />
        ))}
      </View>
      <View style={styles.chips}>
        {COUNTRY_FILTERS.map((c) => (
          <Chip key={c ?? 'all'} label={c ?? 'Tous les pays'} selected={country === c} onPress={() => setCountry(c)} testID={`admin-country-${c ?? 'all'}`} />
        ))}
      </View>
      {error ? (
        <Text color="danger" testID="admin-error">
          {error}
        </Text>
      ) : null}
      {!data ? (
        <SkeletonLines lines={8} />
      ) : (
        <View style={styles.sections} testID="admin-dashboard">
          <Section title="Membres">
            <Grid cols={cols}>
              <Stat label="Owners" value={data.users.owners} sub={`+${data.users.new_owners}`} testID="admin-owners" />
              <Stat label="Pet Sitters" value={data.users.sitters} sub={`+${data.users.new_sitters}`} testID="admin-sitters" />
              <Stat label="Chiens" value={data.pets.dogs} />
              <Stat label="Chats" value={data.pets.cats} />
              <Stat label="En ligne maintenant" value={data.activity.online} testID="admin-online" />
              <Stat label="Actifs aujourd’hui" value={data.activity.today} />
              <Stat label="Actifs sur 7 jours" value={data.activity.week} />
              <Stat label="Actifs sur 30 jours" value={data.activity.month} />
            </Grid>
            <Text variant="caption" color="textMuted">
              « +n » : nouveaux sur la période. Comptes supprimés sur la période : {data.users.deleted}.
            </Text>
          </Section>

          <Section title="Missions">
            <MissionTable missions={data.missions} />
          </Section>

          <Section title="Où les Owners s’arrêtent">
            <Text variant="caption" color="textMuted">
              Owners inscrits sur la période, étape par étape, jusqu’à la mission verrouillée.
            </Text>
            <Funnel steps={data.owner_funnel} testID="admin-owner-funnel" />
            <Grid cols={cols}>
              <Stat label="Demandes" value={data.lost_requests.total} />
              <Stat label="Expirées sans accord" value={data.lost_requests.expired} />
              <Stat label="Annulées par l’Owner" value={data.lost_requests.cancelled} />
              <Stat label="Refusées partout" value={data.lost_requests.all_declined} />
              <Stat label="Prix accepté, jamais payée" value={data.lost_requests.never_paid} />
              <Stat label="Encore ouvertes" value={data.lost_requests.open} />
              <Stat label="Part perdue" value={`${lostShare(data.lost_requests)} %`} />
            </Grid>
          </Section>

          <Section title="Parcours des Pet Sitters">
            <Funnel steps={data.sitter_funnel} testID="admin-sitter-funnel" />
          </Section>

          <Section title="Abonnements">
            <Grid cols={cols}>
              <Stat label="Owner Club actifs" value={data.subscriptions.club_active} sub={`+${data.subscriptions.club_new}`} testID="admin-club" />
              <Stat label="Owner Club résiliés en fin de période" value={data.subscriptions.club_ending} />
              <Stat label="4PetsGo Pro actifs" value={data.subscriptions.pro_active} testID="admin-pro" />
              <Stat label="Pro mensuels · annuels" value={`${data.subscriptions.pro_monthly} · ${data.subscriptions.pro_yearly}`} />
              <Stat label="Pro résiliés en fin de période" value={data.subscriptions.pro_ending} />
            </Grid>
          </Section>

          <Section title="Argent">
            {(['EUR', 'CHF'] as const).map((cur) => {
              const m = data.money[cur];
              if (!m) return null;
              return (
                <Grid key={cur} cols={cols}>
                  <Stat label={`Payé par les Owners · ${cur}`} value={formatMoney(m.paid, cur)} />
                  <Stat label="Revenus 4PetsGo (frais + commissions)" value={formatMoney(platformRevenue(m), cur)} />
                  <Stat label="Pour les Pet Sitters" value={formatMoney(m.to_sitters, cur)} sub={`${formatMoney(m.held, cur)} retenus`} />
                  <Stat label="Remboursé" value={formatMoney(m.refunded, cur)} />
                </Grid>
              );
            })}
          </Section>

          <Section title="Qualité">
            <Grid cols={cols}>
              <Stat label="Note moyenne des Pet Sitters" value={data.quality.rating == null ? '–' : `${data.quality.rating} / 5`} />
              <Stat label="Avis" value={data.quality.reviews} />
              <Stat label="First Night Updates" value={`${data.quality.first_night_sent} / ${data.quality.boarding_started}`} />
              <Stat label="Pet Sitters payables (Stripe)" value={data.quality.sitters_payout_ready} />
            </Grid>
          </Section>
          {series ? <Charts series={series} cols={cols} /> : null}
          {insights ? <Insights insights={insights} cols={cols} /> : null}

          <Section title="Comptabilité">
            <Text variant="callout" color="textMuted">
              Un classeur Excel des 12 derniers mois : résumé, chaque mois par devise (payé, frais, commissions, versé aux Pet Sitters,
              remboursé), une ligne par mission et les pays. Sans nom ni adresse de membre.
            </Text>
            <Button label="Exporter vers Excel" icon="download" loading={exporting} disabled={!series || !insights} onPress={exportExcel} testID="admin-export" />
            {exportNote ? (
              <Text variant="caption" color="danger">
                {exportNote}
              </Text>
            ) : null}
          </Section>
          <GiftsSection />
          <Button label="Actualiser" variant="ghost" icon="refresh-cw" onPress={load} testID="admin-refresh" />
        </View>
      )}
    </Screen>
  );
}

function Bars({ title, points, value, format, testID }: { title: string; points: MonthPoint[]; value: (p: MonthPoint) => number; format?: (n: number) => string; testID?: string }) {
  const bars = chartBars(points, value);
  const total = bars.reduce((a, b) => a + b.value, 0);
  return (
    <View style={styles.chart} testID={testID}>
      <View style={styles.chartHead}>
        <Text variant="bodyStrong" style={styles.flex}>
          {title}
        </Text>
        <Text variant="caption" color="textMuted" raw>
          {format ? format(total) : String(total)}
        </Text>
      </View>
      <View style={styles.bars}>
        {bars.map((b, i) => (
          <View key={i} style={styles.barCol}>
            <Text variant="caption" color="textMuted" raw style={styles.barValue} numberOfLines={1}>
              {b.value ? (format ? format(b.value) : String(b.value)) : ''}
            </Text>
            <View style={styles.barTrack}>
              <View style={[styles.barFill, { height: `${Math.max(b.ratio * 100, b.value ? 3 : 0)}%` }]} />
            </View>
            <Text variant="caption" color="textMuted" style={styles.barLabel}>
              {b.label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function Charts({ series, cols }: { series: AdminSeries; cols: number }) {
  const m = series.months;
  const eur = (n: number) => compactAmount(n, 'EUR');
  const chf = (n: number) => compactAmount(n, 'CHF');
  const hasChf = m.some((p) => (p.money?.CHF?.paid ?? 0) > 0);
  const first = m[0]?.month;
  const last = m[m.length - 1]?.month;
  return (
    <Section title="Évolution sur 12 mois">
      {first && last ? (
        <Text variant="caption" color="textMuted">
          {monthLabel(first)} → {monthLabel(last)}
        </Text>
      ) : null}
      <View style={[styles.chartGrid, cols > 2 ? styles.chartGridWide : null]}>
        <Bars title="Nouveaux membres" points={m} value={(p) => p.new_owners + p.new_sitters} testID="admin-chart-members" />
        <Bars title="Demandes" points={m} value={(p) => p.requests} />
        <Bars title="Missions payées" points={m} value={(p) => p.paid_missions} testID="admin-chart-missions" />
        <Bars title="Revenus 4PetsGo (€)" points={m} value={(p) => (p.money?.EUR?.owner_fees ?? 0) + (p.money?.EUR?.commissions ?? 0)} format={eur} testID="admin-chart-revenue" />
        <Bars title="Payé par les Owners (€)" points={m} value={(p) => p.money?.EUR?.paid ?? 0} format={eur} />
        {hasChf ? <Bars title="Payé par les Owners (CHF)" points={m} value={(p) => p.money?.CHF?.paid ?? 0} format={chf} /> : null}
      </View>
    </Section>
  );
}

function Insights({ insights: i, cols }: { insights: AdminInsights; cols: number }) {
  const services: ServiceKey[] = ['boarding', 'homeVisits', 'dogWalking'];
  return (
    <>
      <Section title="Conversion et fidélité">
        <Grid cols={cols}>
          <Stat label="Demandes avec une réponse" value={`${percent(i.conversion.answered, i.conversion.requests)} %`} />
          <Stat label="Demandes devenues missions payées" value={`${percent(i.conversion.paid, i.conversion.requests)} %`} testID="admin-conversion" />
          <Stat label="Temps de réponse médian" value={i.conversion.median_answer_minutes == null ? '–' : `${i.conversion.median_answer_minutes} min`} />
          <Stat label="Owners qui reviennent" value={`${percent(i.loyalty.returning_owners, i.loyalty.owners_with_mission)} %`} sub={`${i.loyalty.returning_owners} / ${i.loyalty.owners_with_mission}`} />
          <Stat label="Pet Sitters avec une mission" value={i.loyalty.sitters_with_mission} />
          <Stat label="Missions Owner Club" value={i.loyalty.club_missions} />
          <Stat label="Missions payées puis annulées" value={`${percent(i.cancellations.cancelled, i.cancellations.paid)} %`} sub={`${i.cancellations.by_owner} · ${i.cancellations.by_sitter}`} />
          <Stat label="Abonnements, revenu mensuel estimé" value={formatMoney(mrrCents(i.subscriptions_mrr_cents), 'EUR')} testID="admin-mrr" />
        </Grid>
        <Text variant="caption" color="textMuted">
          Annulées : par l’Owner · par le Pet Sitter. Revenu des abonnements estimé d’après les prix ; Stripe a les montants exacts.
        </Text>
      </Section>
      <Section title="Moyennes par service">
        <View style={styles.trow}>
          <Text variant="label" color="textMuted" style={styles.tlabel}>
            {' '}
          </Text>
          {['Missions', 'Prix moyen', 'Jours', 'Revenu 4PetsGo'].map((h) => (
            <Text key={h} variant="label" color="textMuted" style={styles.tcell}>
              {h}
            </Text>
          ))}
        </View>
        {services.map((k) => {
          const a = i.averages[k];
          return (
            <View key={k} style={styles.trow}>
              <Text variant="callout" style={styles.tlabel}>
                {SERVICE_LABELS[k]}
              </Text>
              <Text variant="callout" raw style={styles.tcell}>
                {String(a?.missions ?? 0)}
              </Text>
              <Text variant="callout" raw style={styles.tcell}>
                {a?.avg_price == null ? '–' : formatMoney(a.avg_price, 'EUR')}
              </Text>
              <Text variant="callout" raw style={styles.tcell}>
                {a?.avg_days == null ? '–' : String(a.avg_days)}
              </Text>
              <Text variant="callout" raw style={styles.tcell}>
                {a?.avg_platform == null ? '–' : formatMoney(a.avg_platform, 'EUR')}
              </Text>
            </View>
          );
        })}
      </Section>
      <Section title="Par pays">
        {i.countries.length ? (
          i.countries.map((c) => (
            <View key={c.country} style={styles.trow}>
              <Text variant="bodyStrong" raw style={styles.tlabel}>
                {c.country}
              </Text>
              <Text variant="callout" style={styles.tcell}>
                {c.owners} Owners
              </Text>
              <Text variant="callout" style={styles.tcell}>
                {c.sitters} Pet Sitters
              </Text>
              <Text variant="callout" style={styles.tcell}>
                {c.paid_missions} missions
              </Text>
            </View>
          ))
        ) : (
          <Text variant="caption" color="textMuted">
            Aucun membre pour le moment.
          </Text>
        )}
      </Section>
      <Section title="Santé des paiements">
        <Grid cols={cols}>
          <Stat label="Virements en attente" value={i.payments_health.jobs_pending} />
          <Stat label="Virements en échec" value={i.payments_health.jobs_failed} testID="admin-jobs-failed" />
          <Stat label="Paiements commencés, non terminés" value={i.payments_health.checkout_open} />
          <Stat label="Pet Sitters sans compte de versement" value={i.payments_health.sitters_without_payout} />
        </Grid>
      </Section>
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card style={styles.section}>
      <Text variant="title">{title}</Text>
      {children}
    </Card>
  );
}

function Grid({ cols, children }: { cols: number; children: React.ReactNode }) {
  return <View style={styles.grid}>{wrap(children, cols)}</View>;
}
function wrap(children: React.ReactNode, cols: number) {
  const list = (Array.isArray(children) ? children : [children]).flat().filter(Boolean);
  return list.map((c, i) => (
    <View key={i} style={{ width: `${100 / cols}%`, padding: spacing.xxs }}>
      {c}
    </View>
  ));
}

function Stat({ label, value, sub, testID }: { label: string; value: number | string; sub?: string; testID?: string }) {
  return (
    <View style={styles.stat} testID={testID}>
      <Text variant="displayS" raw>
        {String(value)}
      </Text>
      <Text variant="caption" color="textMuted">
        {label}
      </Text>
      {sub ? (
        <Text variant="caption" color="primary" raw>
          {sub}
        </Text>
      ) : null}
    </View>
  );
}

function MissionTable({ missions }: { missions: AdminDashboard['missions'] }) {
  const rows: { key: keyof MissionCounts; label: string }[] = [
    { key: 'requests', label: 'Demandes' },
    { key: 'accepted', label: 'Prix accepté' },
    { key: 'awaiting_payment', label: 'En attente de paiement' },
    { key: 'validated', label: 'Validées (payées)' },
    { key: 'in_progress', label: 'En cours' },
    { key: 'completed', label: 'Terminées' },
    { key: 'cancelled_owner', label: 'Annulées par l’Owner' },
    { key: 'cancelled_sitter', label: 'Annulées par le Pet Sitter' },
  ];
  const total = missionTotals(missions);
  return (
    <View testID="admin-missions">
      <View style={styles.trow}>
        <Text variant="label" color="textMuted" style={styles.tlabel}>
          {' '}
        </Text>
        {SERVICES.map((s) => (
          <Text key={s.key} variant="label" color="textMuted" style={styles.tcell}>
            {s.label}
          </Text>
        ))}
        <Text variant="label" style={styles.tcell}>
          Total
        </Text>
      </View>
      {rows.map((r) => (
        <View key={r.key} style={styles.trow}>
          <Text variant="callout" style={styles.tlabel}>
            {r.label}
          </Text>
          {SERVICES.map((s) => (
            <Text key={s.key} variant="callout" raw style={styles.tcell}>
              {String(missions[s.key]?.[r.key] ?? 0)}
            </Text>
          ))}
          <Text variant="bodyStrong" raw style={styles.tcell}>
            {String(total[r.key])}
          </Text>
        </View>
      ))}
    </View>
  );
}

function Funnel({ steps, testID }: { steps: FunnelStep[]; testID: string }) {
  const rows = funnelRows(steps);
  return (
    <View style={styles.funnel} testID={testID}>
      {rows.map((r) => (
        <View key={r.step} style={styles.frow}>
          <View style={styles.fhead}>
            <Text variant="callout" style={styles.flex}>
              {r.label}
            </Text>
            <Text variant="bodyStrong" raw>
              {String(r.n)}
            </Text>
            <Text variant="caption" color={r.biggestDrop ? 'danger' : 'textMuted'} raw style={styles.fpct}>
              {r.fromPrevious == null ? '' : `${r.fromPrevious} %`}
            </Text>
          </View>
          <View style={styles.bar}>
            <View style={[styles.fill, { width: `${Math.max(r.fromStart, r.n > 0 ? 2 : 0)}%` }, r.biggestDrop ? styles.fillDrop : null]} />
          </View>
          {r.biggestDrop ? (
            <Text variant="caption" color="danger" testID={`${testID}-drop`}>
              La plus grande perte est ici.
            </Text>
          ) : null}
        </View>
      ))}
    </View>
  );
}

const styles = themedStyles(() => ({
  mfa: { gap: spacing.md, maxWidth: 520, alignSelf: 'center', width: '100%' },
  qrWrap: { alignSelf: 'center', backgroundColor: colors.surface, padding: spacing.sm, borderRadius: concentricRadius(radius.lg, spacing.lg)},
  qr: { width: 200, height: 200 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.sm },
  sections: { gap: spacing.md },
  section: { gap: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -spacing.xxs },
  stat: { backgroundColor: colors.brandSurface, borderRadius: radius.md, padding: spacing.sm, gap: 2, minHeight: 76 },
  trow: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.xxs + 1, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  tlabel: { flex: 2 },
  tcell: { flex: 1, textAlign: 'right' },
  funnel: { gap: spacing.sm },
  frow: { gap: 4 },
  fhead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  fpct: { width: 56, textAlign: 'right' },
  flex: { flex: 1 },
  chart: { gap: spacing.xs, flexGrow: 1, flexBasis: '45%' },
  chartGrid: { gap: spacing.lg },
  chartGridWide: { flexDirection: 'row', flexWrap: 'wrap' },
  chartHead: { flexDirection: 'row', alignItems: 'center' },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.xxs, height: 150 },
  barCol: { flex: 1, alignItems: 'center', gap: 2 },
  barValue: { fontSize: 9 },
  barTrack: { width: '72%', height: 104, justifyContent: 'flex-end', borderRadius: radius.sm, overflow: 'hidden', backgroundColor: colors.groupedBackground },
  barFill: { width: '100%', backgroundColor: colors.primary, borderTopLeftRadius: radius.sm, borderTopRightRadius: radius.sm },
  barLabel: { fontSize: 10 },
  bar: { height: 8, borderRadius: radius.pill, backgroundColor: colors.border, overflow: 'hidden' },
  fill: { height: 8, borderRadius: radius.pill, backgroundColor: colors.primary },
  fillDrop: { backgroundColor: colors.danger },
}));

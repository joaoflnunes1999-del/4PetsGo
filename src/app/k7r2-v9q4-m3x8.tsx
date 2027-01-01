import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { AdminTabBar, Picker } from '@/components/admin/AdminParts';
import { AdminSubTabs, AdminTabContent, type AdminData } from '@/components/admin/AdminTabs';
import { Button, Card, EmptyState, Input, Screen, SkeletonLines, Text } from '@/components/ui';
import { subCounts, todoCount } from '@/features/admin/todo';
import { accountingSheets, ADMIN_TABS, firstSub, PERIODS, reloadDelay, SUBSCRIPTION_KINDS, type AdminTabKey, type GrowthUnit } from '@/features/admin/admin';
import { buildXlsx } from '@/features/admin/xlsx';
import { currentLanguage, tr } from '@/i18n';
import {
  adminStatus,
  enrollTotp,
  fetchAdminDashboard,
  fetchAdminGrowth,
  fetchAdminInsights,
  fetchAdminMarketing,
  fetchAdminRecent,
  fetchAdminSeries,
  fetchAdminTips,
  fetchIndividualWatch,
  fetchAdminDocuments,
  fetchMissionLines,
  fetchTipLines,
  verifiedTotp,
  verifyTotp,
  watchAdminPulses,
  fetchAdminTodo,
} from '@/lib/admin';
import { saveXlsx } from '@/lib/saveFile';
import { signOutRemote } from '@/lib/remote';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { useAppStore } from '@/store/useAppStore';
import { colors, radius, spacing, concentricRadius, themedStyles } from '@/theme';

const COUNTRY_FILTERS: (string | null)[] = [null, 'FR', 'CH', 'BE', 'PT', 'DE', 'ES', 'IT', 'NL'];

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
  // « À faire » first (31/12/2026): what waits for the founder.
  const [tab, setTab] = useState<AdminTabKey>('todo');
  const [sub, setSub] = useState(firstSub('todo'));
  const [days, setDays] = useState<number | null>(30);
  const [country, setCountry] = useState<string | null>(null);
  const [unit, setUnit] = useState<GrowthUnit>('month');
  const [data, setData] = useState<AdminData>({});
  const [error, setError] = useState<string>();
  const [exporting, setExporting] = useState(false);
  const [exportNote, setExportNote] = useState<string>();

  const fetchAll = useCallback(
    () =>
      Promise.all([
        fetchAdminDashboard(days, country),
        fetchAdminSeries(12, country),
        fetchAdminInsights(days, country),
        fetchAdminGrowth(unit, country),
        fetchAdminRecent(null, 12),
        fetchAdminRecent(SUBSCRIPTION_KINDS, 8),
        fetchAdminMarketing(days, country),
        fetchAdminTips(days, country),
        fetchIndividualWatch(),
        fetchAdminDocuments('pending'),
        fetchAdminTodo(),
      ]),
    [days, country, unit],
  );
  const apply = useCallback((res: Awaited<ReturnType<typeof fetchAll>>) => {
    const [dashboard, series, insights, growth, recent, subscriptions, marketing, tips, individuals, documents, todo] = res;
    setData((prev) => ({
      dashboard: dashboard.ok ? dashboard.value : prev.dashboard,
      series: series.ok ? series.value : prev.series,
      insights: insights.ok ? insights.value : prev.insights,
      growth: growth.ok ? growth.value : prev.growth,
      recent: recent.ok ? recent.value : prev.recent,
      subscriptions: subscriptions.ok ? subscriptions.value : prev.subscriptions,
      marketing: marketing.ok ? marketing.value : prev.marketing,
      tips: tips.ok ? tips.value : prev.tips,
      individuals: individuals.ok ? individuals.value : prev.individuals,
      pendingDocuments: documents.ok ? documents.value.length : prev.pendingDocuments,
      todo: todo.ok ? todo.value : prev.todo,
    }));
    const failed = res.find((r) => !r.ok);
    setError(failed && !failed.ok ? failed.error : undefined);
  }, []);

  // Live: each pulse (sign-up, pet, subscription, request, payment, tip…) reloads the numbers; a burst gives one
  // reload. No polling: the server sends the pulses (Realtime), and the channel catches up when it (re)joins.
  const load = useRef<() => void>(() => undefined);
  useEffect(() => {
    let alive = true;
    load.current = () => {
      fetchAll().then((res) => alive && apply(res));
    };
    load.current();
    return () => {
      alive = false;
    };
  }, [fetchAll, apply]);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let first = 0;
    const stop = watchAdminPulses(() => {
      const now = Date.now();
      if (!timer) first = now;
      else clearTimeout(timer);
      timer = setTimeout(() => {
        timer = undefined;
        load.current();
      }, reloadDelay(first, now));
    });
    return () => {
      if (timer) clearTimeout(timer);
      stop();
    };
  }, []);

  const reloadTodo = useCallback(() => {
    fetchAdminTodo().then((r) => r.ok && setData((prev) => ({ ...prev, todo: r.value })));
  }, []);

  const openTab = (k: AdminTabKey) => {
    setTab(k);
    setSub(firstSub(k));
  };

  /** Accounting workbook: the last 12 months (summary, months, missions, tips apart, members, subscriptions, countries). */
  const exportExcel = async () => {
    const { dashboard, series, insights } = data;
    if (!dashboard || !series || !insights || exporting) return;
    setExporting(true);
    setExportNote(undefined);
    const from = `${series.months[0]?.month ?? new Date().toISOString().slice(0, 7)}-01`;
    const to = new Date().toISOString().slice(0, 10);
    const [lines, tips, growth] = await Promise.all([fetchMissionLines(from, to, country), fetchTipLines(from, to, country), fetchAdminGrowth('month', country)]);
    const failed = [lines, tips, growth].find((r) => !r.ok);
    if (failed && !failed.ok) {
      setExporting(false);
      return setExportNote(failed.error);
    }
    if (!lines.ok || !tips.ok || !growth.ok) return;
    const lang = currentLanguage();
    const sheets = accountingSheets({ dashboard, insights, series, growth: growth.value, missions: lines.value, tips: tips.value, from, to }, (fr) => tr(fr, lang));
    const ok = await saveXlsx(buildXlsx(sheets), `4petsgo-comptabilite-${to}${country ? `-${country}` : ''}.xlsx`);
    setExporting(false);
    setExportNote(ok ? undefined : tr('Le fichier n’a pas pu être créé. Réessayez.', lang));
  };

  const cols = bp === 'phone' ? 2 : 4;
  const subs = ADMIN_TABS.find((t) => t.key === tab)?.subs ?? [];
  return (
    <Screen wide title="Admin">
      <View style={styles.head}>
        <AdminTabBar value={tab} onChange={openTab} counts={{ todo: todoCount(data.todo) }} />
        <AdminSubTabs tab={tab} subs={subs} value={sub} onChange={setSub} counts={tab === 'todo' ? subCounts(data.todo) : undefined} />
        {/* « À faire » is not filtered by period or country. */}
        <View style={[styles.filters, tab === 'todo' ? styles.hidden : null]}>
          <Picker title="Période" value={days} options={PERIODS.map((p) => ({ value: p.days, label: p.label }))} onChange={setDays} testID="admin-period" />
          <Picker title="Pays" value={country} options={COUNTRY_FILTERS.map((c) => ({ value: c, label: c ?? 'Tous les pays' }))} onChange={setCountry} testID="admin-country" />
        </View>
      </View>
      {error ? (
        <Text color="danger" testID="admin-error">
          {error}
        </Text>
      ) : null}
      {!data.dashboard ? (
        <SkeletonLines lines={8} />
      ) : (
        <View style={styles.sections} testID="admin-dashboard">
          <AdminTabContent
            tab={tab}
            sub={sub}
            data={data}
            cols={cols}
            unit={unit}
            onUnit={setUnit}
            onExport={exportExcel}
            exporting={exporting}
            exportNote={exportNote}
            onSignOut={onSignOut}
            onTodoChanged={reloadTodo}
            onOpen={(t, s) => {
              setTab(t);
              setSub(s);
            }}
          />
        </View>
      )}
    </Screen>
  );
}

const styles = themedStyles(() => ({
  hidden: { display: 'none' },
  mfa: { gap: spacing.md, maxWidth: 520, alignSelf: 'center', width: '100%' },
  qrWrap: { alignSelf: 'center', backgroundColor: colors.surface, padding: spacing.sm, borderRadius: concentricRadius(radius.lg, spacing.lg) },
  qr: { width: 200, height: 200 },
  head: { gap: spacing.sm, marginBottom: spacing.md },
  filters: { flexDirection: 'row', gap: spacing.sm },
  sections: { gap: spacing.md },
}));

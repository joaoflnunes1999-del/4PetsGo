import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { AgendaProButton, AgendaProPanel } from '@/components/calendar/AgendaPro';
import { ProBadge } from '@/components/pro/ProBadge';
import { MissionDayCard } from '@/components/calendar/MissionDayCard';
import { MonthCalendar, type DayMark } from '@/components/calendar/MonthCalendar';
import { Button, Card, ConfirmSheet, Icon, Screen, Sheet, Tappable, Text } from '@/components/ui';
import { addDays, addHolidayRange, daysOf, selectDay, shiftMonth, toggleHoliday, type DayIso, type Range } from '@/features/calendar/calendar';
import { gridColumns } from '@/features/layout/breakpoints';
import { commissionRateFor } from '@/features/pricing/sitterShare';
import { bookedDaysBySitter, holidayPeriods, missionsOnDay, withMissionEnds } from '@/features/sitters/availability';
import { demandLevels, demoAreaDemand, peakDays } from '@/features/calendar/demand';
import { isProActive } from '@/features/pro/pro';
import { isoWeekday } from '@/features/sitters/capacity';
import { formatDay, toIsoDay } from '@/lib/dates';
import { fetchAreaDemand } from '@/lib/remote';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { useAppStore } from '@/store/useAppStore';
import { colors, radius, spacing, themedStyles } from '@/theme';
import { refreshAll } from '@/store/accountSync';

const MONTHS_AHEAD = 6;

/**
 * Pet Sitter agenda, its own tab (Demandes · Agenda · Profil, founder's requests of 01/12/2026): missions appear on their days (from the server and this
 * device), and the Pet Sitter marks holidays (a day, or a whole period). Holidays are saved on the profile
 * (`unavailable_dates`): the Pet Sitter disappears from searches on those dates, and an Owner's booking calendar
 * cannot pick them (the same days are struck through there).
 */
export default function AgendaScreen() {
  const mySitter = useAppStore((s) => s.mySitter);
  const storedRequests = useAppStore((s) => s.requests);
  const chats = useAppStore((s) => s.chats);
  const requests = withMissionEnds(storedRequests, chats);
  const remoteBooked = useAppStore((s) => s.remoteBooked);
  const [periodMode, setPeriodMode] = useState(false);
  const [period, setPeriod] = useState<Range>();
  // A mission day touched: its missions in a sheet (on the web, hovering already shows them).
  const [missionDay, setMissionDay] = useState<DayIso>();
  const [info, setInfo] = useState(false);
  // Releasing every holiday at once asks first, in red (UX review, rule 14).
  const [confirmClear, setConfirmClear] = useState(false);
  // Pro (founder's request, 03/12/2026): the agenda has two tabs, the calendar and the Pro settings.
  const [view, setView] = useState<'calendar' | 'holidays' | 'settings'>('calendar');
  // A holiday tapped outside « Bloquer mes vacances »: a sheet to free it.
  const [holidayDay, setHolidayDay] = useState<DayIso>();
  const bp = useBreakpoint();
  const columns = Math.min(2, gridColumns(bp));
  // On a phone the tabs share one line: no icon, the small Pro seal (founder's report, 04/12/2026).
  const phone = bp === 'phone';
  // Agenda Pro: the demand of the area, day by day (server: counts only; demo: example numbers).
  const pro = isProActive(mySitter?.proUntil);
  const uid = useAppStore((s) => s.sync?.uid);
  const live = isSupabaseConfigured && !!uid;
  const [demand, setDemand] = useState<{ counts: Record<string, number>; error?: string }>();
  useEffect(() => {
    if (!pro || !live) return;
    let alive = true;
    fetchAreaDemand()
      .then((counts) => alive && setDemand({ counts }))
      .catch((e: Error) => alive && setDemand({ counts: {}, error: e.message }));
    return () => {
      alive = false;
    };
  }, [pro, live]);

  if (!mySitter) {
    return (
      <Screen hero={{ title: 'Agenda' }}>
        <Text variant="body" color="textMuted">
          L’agenda est réservé aux Pet Sitters.
        </Text>
      </Screen>
    );
  }

  const today = toIsoDay(new Date());
  const holidays = mySitter.unavailableDates;
  const missionDays = new Set(bookedDaysBySitter(requests, remoteBooked)[mySitter.id] ?? []);
  const marks: Record<DayIso, DayMark> = {};
  holidays.forEach((d) => (marks[d] = 'holiday'));
  missionDays.forEach((d) => (marks[d] = 'mission'));
  const rules = mySitter.agendaRules;
  const start = { year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) };
  const months = Array.from({ length: MONTHS_AHEAD }, (_, i) => shiftMonth(start.year, start.month, i));
  // Pro: weekly days off, shown on the coming days that hold nothing else.
  if (pro && rules?.weeklyOffDays.length) {
    for (let i = 0; i < MONTHS_AHEAD * 31; i++) {
      const d = addDays(today, i);
      if (!marks[d] && rules.weeklyOffDays.includes(isoWeekday(d))) marks[d] = 'rest';
    }
  }
  const counts = pro ? (live ? demand?.counts : demoAreaDemand(today)) : undefined;
  const levels = counts ? demandLevels(counts) : {};
  const heat = Object.fromEntries(Object.entries(levels).filter(([, l]) => l > 0)) as Record<DayIso, 1 | 2 | 3>;
  const save = (next: DayIso[]) => useAppStore.getState().updateMySitter({ unavailableDates: next.filter((d) => d >= today) });

  const rate = commissionRateFor(mySitter.pawPoints, mySitter.proUntil);
  const missionsOf = (day: DayIso) => missionsOnDay(requests, mySitter.id, day);
  const hoverCard = (day: DayIso) => {
    const found = missionDays.has(day) ? missionsOf(day) : [];
    return found.length ? <MissionDayCard request={found[0]} commissionRate={rate} floating /> : null;
  };
  const press = (day: DayIso) => {
    if (missionDays.has(day) && !periodMode) {
      setMissionDay(day);
      return;
    }
    if (day < today) return;
    // Holidays are set only with « Bloquer mes vacances » (founder's request, 03/12/2026): a plain tap never marks one.
    if (periodMode) setPeriod((r) => selectDay(r, day, { blocked: missionDays }));
    else if (holidays.includes(day)) setHolidayDay(day);
  };
  const upcomingHolidays = holidays.filter((d) => d >= today).length;
  const upcomingMissions = [...missionDays].filter((d) => d >= today).length;

  return (
    <Screen
      onRefresh={refreshAll}
      hero={{ title: 'Agenda' }}
      wide
      footer={
        periodMode ? (
          <View style={styles.footerRow}>
            <Button
              label="Annuler"
              variant="secondary"
              onPress={() => {
                setPeriodMode(false);
                setPeriod(undefined);
                setView('holidays');
              }}
              style={styles.flex}
            />
            <Button
              label={
                !period
                  ? 'Touchez le premier puis le dernier jour'
                  : period.end && period.end !== period.start
                    ? `Vacances du ${formatDay(period.start)} au ${formatDay(period.end)}`
                    : `Vacances le ${formatDay(period.start)}`
              }
              disabled={!period}
              onPress={() => {
                if (!period) return;
                save(addHolidayRange(holidays, { start: period.start, end: period.end ?? period.start }, missionDays));
                setPeriodMode(false);
                setPeriod(undefined);
                setView('holidays');
              }}
              style={styles.flex2}
              testID="agenda-period-save"
            />
          </View>
        ) : undefined
      }>
      {/* Tabs (founder's requests, 03/12/2026): Calendrier · Vacances (free) · Réglages (Pro, its one seal). */}
      {!periodMode ? (
        <View style={styles.tabs} accessibilityRole="tablist">
          {(pro ? (['calendar', 'holidays', 'settings'] as const) : (['calendar', 'holidays'] as const)).map((v) => (
            <Tappable
              key={v}
              accessibilityRole="tab"
              accessibilityState={{ selected: view === v }}
              onPress={() => {
                setView(v);
                setPeriodMode(false);
                setPeriod(undefined);
              }}
              style={[styles.tab, phone ? styles.tabPhone : null, view === v ? styles.tabOn : null]}
              testID={`agenda-tab-${v}`}>
              {phone ? null : (
                <Icon name={v === 'calendar' ? 'calendar' : v === 'holidays' ? 'mci:island' : 'sliders'} size={16} color={view === v ? 'primary' : 'text'} />
              )}
              <Text variant={phone ? 'callout' : 'bodyStrong'} color={view === v ? 'primary' : 'text'} numberOfLines={1} style={phone ? styles.tabLabel : null}>
                {v === 'calendar' ? 'Calendrier' : v === 'holidays' ? 'Vacances' : 'Réglages'}
              </Text>
              {/* The one Pro seal of the agenda: everything in « Réglages » comes with 4PetsGo Pro. */}
              {v === 'settings' ? <ProBadge compact={phone} /> : null}
            </Tappable>
          ))}
        </View>
      ) : null}

      {pro && view === 'settings' && !periodMode ? (
        <AgendaProPanel sitter={mySitter} peaks={peakDays(levels)} demandError={demand?.error} />
      ) : view === 'holidays' && !periodMode ? (
        <Card style={styles.summary} testID="agenda-holidays">
          <View style={styles.legendRow}>
            <View style={[styles.swatch, styles.swatchHoliday]}>
              <Icon name="mci:island" size={13} color="textMuted" />
            </View>
            <Text variant="title" style={styles.flex}>
              Mes vacances
            </Text>
            <Text variant="bodyStrong" testID="agenda-holidays-days">
              {upcomingHolidays}
            </Text>
          </View>
          <Text variant="caption" color="textMuted">
            Ces jours-là, vous n’apparaissez pas dans les recherches et aucun Owner ne peut les réserver.
          </Text>
          {holidayPeriods(holidays, today).length ? (
            holidayPeriods(holidays, today).map((h) => (
              <View key={h.start} style={styles.period} testID={`agenda-holiday-${h.start}`}>
                <Text variant="callout" style={styles.flex}>
                  {h.end === h.start ? formatDay(h.start) : `Du ${formatDay(h.start)} au ${formatDay(h.end)}`}
                </Text>
                <Button
                  label="Libérer"
                  size="sm"
                  variant="secondary"
                  onPress={() => {
                    const free = new Set(daysOf(h.start, h.end));
                    save(holidays.filter((d) => !free.has(d)));
                  }}
                  testID={`agenda-free-${h.start}`}
                />
              </View>
            ))
          ) : (
            <Text variant="callout" color="textMuted">
              Aucune vacance prévue.
            </Text>
          )}
          <Button
            label="Bloquer mes vacances"
            icon="mci:island"
            onPress={() => {
              // The period is picked on the calendar, then the « Vacances » tab comes back.
              setView('calendar');
              setPeriodMode(true);
            }}
            testID="agenda-period"
          />
          {holidays.length ? <Button label="Libérer tous mes jours de vacances" variant="ghost" onPress={() => setConfirmClear(true)} testID="agenda-clear" /> : null}
        </Card>
      ) : (
        <>
      <Card style={styles.summary}>
        {/* Icons and counts only; the explanation is behind « i » (founder's request, 03/12/2026). */}
        <View style={styles.legendRow}>
          <View style={styles.count} accessibilityLabel={`Missions : ${upcomingMissions}`}>
            <View style={[styles.swatch, styles.swatchMission]}>
              <Icon name="mci:paw" size={12} color={colors.primary} />
            </View>
            <Text variant="bodyStrong" testID="agenda-missions-count">
              {upcomingMissions}
            </Text>
          </View>
          <View style={styles.count} accessibilityLabel={`Vacances : ${upcomingHolidays}`}>
            <View style={[styles.swatch, styles.swatchHoliday]}>
              <Icon name="mci:island" size={13} color="textMuted" />
            </View>
            <Text variant="bodyStrong" testID="agenda-holidays-count">
              {upcomingHolidays}
            </Text>
          </View>
          <View style={styles.flex} />
          <Tappable accessibilityRole="button" accessibilityLabel="Comment marche l’agenda" onPress={() => setInfo(true)} style={styles.info} testID="agenda-info">
            <Icon name="info" size={20} color="primary" />
          </Tappable>
        </View>
      </Card>

      {/* Free Pet Sitter: what the agenda Pro adds (once Pro, the « Réglages » tab replaces this button). */}
      {!pro && (Platform.OS === 'web' || !live) ? <AgendaProButton sitter={mySitter} /> : null}

      <View style={[styles.months, columns > 1 ? styles.monthsGrid : null]}>
        {months.map((m) => (
          <View key={`${m.year}-${m.month}`} style={[styles.monthCard, columns > 1 ? styles.monthHalf : null]}>
            <MonthCalendar
              year={m.year}
              month={m.month}
              min={today}
              marks={marks}
              heat={heat}
              range={periodMode ? period : undefined}
              blocked={periodMode ? missionDays : undefined}
              onPressDay={press}
              renderHover={periodMode ? undefined : hoverCard}
              testIDPrefix="agenda-day"
            />
          </View>
        ))}
      </View>
        </>
      )}
      <Sheet visible={info} onClose={() => setInfo(false)} title="Agenda">
        <View style={styles.infoSheet}>
          <View style={styles.legendRow}>
            <View style={[styles.swatch, styles.swatchMission]}>
              <Icon name="mci:paw" size={12} color={colors.primary} />
            </View>
            <Text variant="callout" style={styles.flex}>
              Missions à venir : ces jours sont bloqués automatiquement. Touchez-en un (ou survolez-le) pour voir la mission.
            </Text>
          </View>
          <View style={styles.legendRow}>
            <View style={[styles.swatch, styles.swatchHoliday]}>
              <Icon name="mci:island" size={13} color="textMuted" />
            </View>
            <Text variant="callout" style={styles.flex}>
              Jours de vacances : touchez « Bloquer mes vacances », puis le premier et le dernier jour (ou un seul jour). Ces jours-là, vous n’apparaissez pas dans les recherches et aucun Owner ne peut les réserver. Touchez un jour de vacances pour le libérer.
            </Text>
          </View>
        </View>
      </Sheet>
      <Sheet visible={!!holidayDay} onClose={() => setHolidayDay(undefined)} title={holidayDay ? formatDay(holidayDay) : ''}>
        <View style={styles.infoSheet}>
          <Text variant="callout" color="textMuted">
            Jour de vacances : vous n’apparaissez pas dans les recherches.
          </Text>
          <Button
            label="Libérer ce jour"
            variant="secondary"
            onPress={() => {
              if (holidayDay) save(toggleHoliday(holidays, holidayDay, missionDays));
              setHolidayDay(undefined);
            }}
            testID="agenda-free-day"
          />
        </View>
      </Sheet>
      <Sheet visible={!!missionDay} onClose={() => setMissionDay(undefined)} title={missionDay ? formatDay(missionDay) : ''}>
        {missionDay && missionsOf(missionDay).length ? (
          missionsOf(missionDay).map((r) => (
            <View key={r.id} style={styles.sheetMission}>
              <MissionDayCard request={r} commissionRate={rate} />
              <Button
                label="Voir la mission"
                variant="secondary"
                icon="chevron-right"
                onPress={() => {
                  setMissionDay(undefined);
                  router.push({ pathname: '/request/[id]', params: { id: r.id } });
                }}
                testID={`mission-day-open-${r.id}`}
              />
            </View>
          ))
        ) : (
          <Text variant="callout" color="textMuted">
            Jour réservé pour une mission.
          </Text>
        )}
      </Sheet>
      <Button label="Voir mon profil public" variant="secondary" icon="eye" onPress={() => router.push({ pathname: '/sitter/[id]', params: { id: mySitter.id } })} />
      <ConfirmSheet
        visible={confirmClear}
        title="Libérer tous vos jours de vacances ?"
        message="Les propriétaires pourront de nouveau vous envoyer des demandes à ces dates."
        confirmLabel="Tout libérer"
        destructive
        onConfirm={() => {
          save([]);
          setConfirmClear(false);
        }}
        onClose={() => setConfirmClear(false)}
      />
    </Screen>
  );
}


const styles = themedStyles(() => ({
  flex: { flex: 1 },
  flex2: { flex: 2 },
  footerRow: { flexDirection: 'row', gap: spacing.sm },
  summary: { gap: spacing.sm },
  count: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginRight: spacing.lg },
  info: { width: 36, height: 36, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brandSurface },
  infoSheet: { gap: spacing.md },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, alignItems: 'stretch' },
  period: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  tab: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm, paddingHorizontal: spacing.lg, borderRadius: radius.pill, backgroundColor: colors.surfaceMuted, borderWidth: 1.5, borderColor: 'transparent' },
  tabPhone: { flex: 1, flexBasis: 0, justifyContent: 'center', gap: spacing.xxs, paddingHorizontal: spacing.xs, minWidth: 0 },
  tabLabel: { fontWeight: '600', flexShrink: 1 },
  tabOn: { backgroundColor: colors.brandSurface, borderColor: colors.action },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  swatch: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  swatchMission: { backgroundColor: colors.brandSurface },
  swatchHoliday: { backgroundColor: colors.surfaceMuted, borderWidth: 1.5, borderColor: colors.textSubtle, borderStyle: 'dashed' },
  months: { gap: spacing.lg },
  sheetMission: { gap: spacing.md },
  monthsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  monthCard: { padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  monthHalf: { width: '48.5%' },
}));

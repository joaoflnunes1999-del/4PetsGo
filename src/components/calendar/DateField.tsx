import { useState } from 'react';
import { View } from 'react-native';

import { Button, Icon, Sheet, Tappable, Text } from '@/components/ui';
import { addDays, daysOf, rangeLength, selectDay, shiftMonth, type DayIso, type Range } from '@/features/calendar/calendar';
import { formatDay, formatRange, toIsoDay } from '@/lib/dates';
import { useIsWide } from '@/lib/useBreakpoint';
import { colors, concentricRadius, radius, spacing, themedStyles } from '@/theme';

import { MonthCalendar } from './MonthCalendar';

type Props = {
  startDate: DayIso;
  days: number;
  /** Dog walking: one day only (the number of walks is chosen apart). */
  single?: boolean;
  /** Days that cannot be booked (the chosen Pet Sitter's holidays and missions). */
  blocked?: ReadonlySet<DayIso>;
  /** Among them, the Pet Sitter's holidays (island icon). */
  holidays?: ReadonlySet<DayIso>;
  onChange: (startDate: DayIso, days: number) => void;
  testID?: string;
};

const MAX_DAYS = 30;
const AHEAD_DAYS = 365;

/**
 * Date of a booking: a calendar icon and the chosen dates; a tap opens a small calendar (Booking / Airbnb style)
 * where the stay is picked in two taps. Days the Pet Sitter cannot take are struck through and cannot be picked,
 * so the booking calendar always matches the Pet Sitter's agenda.
 */
export function DateField({ startDate, days, single, blocked, holidays, onChange, testID = 'date-field' }: Props) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Range>();
  const [view, setView] = useState({ year: Number(startDate.slice(0, 4)), month: Number(startDate.slice(5, 7)) });
  const wide = useIsWide();
  const today = toIsoDay(new Date());
  const max = addDays(today, AHEAD_DAYS);
  const shown = single ? 1 : days;

  const openPicker = () => {
    const current = { start: startDate, end: single ? undefined : addDays(startDate, days - 1) };
    // Dates that are no longer free (the Pet Sitter's agenda changed) are not kept as the starting selection.
    const taken = daysOf(current.start, current.end ?? current.start).some((d) => blocked?.has(d));
    setDraft(taken ? undefined : current);
    setView({ year: Number(startDate.slice(0, 4)), month: Number(startDate.slice(5, 7)) });
    setOpen(true);
  };
  const press = (day: DayIso) => setDraft((r) => selectDay(r, day, { blocked, single, maxDays: MAX_DAYS }));
  const apply = () => {
    if (!draft) return;
    onChange(draft.start, single ? days : rangeLength(draft));
    setOpen(false);
  };
  const months = wide && !single ? [view, shiftMonth(view.year, view.month, 1)] : [view];
  const atStart = view.year * 12 + view.month <= Number(today.slice(0, 4)) * 12 + Number(today.slice(5, 7));
  const n = draft ? rangeLength(draft) : 0;

  return (
    <>
      <Tappable accessibilityRole="button" accessibilityLabel="Choisir les dates" onPress={openPicker} style={styles.field} testID={testID}>
        <View style={styles.icon}>
          <Icon name="calendar" size={20} color="primary" />
        </View>
        <View style={styles.flex}>
          <Text variant="caption" color="textMuted">
            {single ? 'Date' : 'Dates'}
          </Text>
          <Text variant="bodyStrong" testID={`${testID}-value`}>
            {formatRange(startDate, shown)}
          </Text>
        </View>
        {!single ? (
          <Text variant="callout" color="textMuted">
            {`${days} jour${days > 1 ? 's' : ''}`}
          </Text>
        ) : null}
        <Icon name="chevron-right" size={18} color="textSubtle" />
      </Tappable>

      <Sheet visible={open} onClose={() => setOpen(false)} title={single ? 'Choisissez la date' : 'Choisissez vos dates'} wide={months.length > 1}>
        <View style={styles.nav}>
          <Tappable accessibilityRole="button" accessibilityLabel="Mois précédent" disabled={atStart} onPress={() => setView(shiftMonth(view.year, view.month, -1))} style={[styles.arrow, atStart ? styles.arrowOff : null]} testID="calendar-prev">
            <Icon name="chevron-left" size={20} />
          </Tappable>
          <Text variant="callout" color="textMuted" align="center" style={styles.flex}>
            {single ? 'Touchez le jour de la promenade.' : draft?.end ? `${formatDay(draft.start)} → ${formatDay(draft.end)}` : 'Touchez le premier jour, puis le dernier.'}
          </Text>
          <Tappable accessibilityRole="button" accessibilityLabel="Mois suivant" onPress={() => setView(shiftMonth(view.year, view.month, 1))} style={styles.arrow} testID="calendar-next">
            <Icon name="chevron-right" size={20} />
          </Tappable>
        </View>
        <View style={styles.months}>
          {months.map((m) => (
            <MonthCalendar key={`${m.year}-${m.month}`} year={m.year} month={m.month} range={draft} onPressDay={press} min={today} max={max} blocked={blocked} holidays={holidays} />
          ))}
        </View>
        {blocked?.size ? (
          <View style={styles.legend}>
            <Text variant="caption" color="textSubtle" raw style={styles.strike}>
              12
            </Text>
            <Text variant="caption" color="textMuted">
              Jours où le Pet Sitter n’est pas disponible
            </Text>
          </View>
        ) : null}
        {holidays?.size ? (
          <View style={styles.legend} testID="calendar-holiday-legend">
            <Icon name="mci:island" size={16} color="textMuted" />
            <Text variant="caption" color="textMuted">
              Le Pet Sitter est en vacances
            </Text>
          </View>
        ) : null}
        <View style={styles.actions}>
          <Button label="Effacer" variant="secondary" onPress={() => setDraft(undefined)} style={styles.flex} testID="calendar-clear" />
          <Button
            label={single || !draft?.end ? 'Valider' : `Valider · ${n} jour${n > 1 ? 's' : ''}`}
            disabled={!draft || (!single && !draft.end)}
            onPress={apply}
            style={styles.flex}
            testID="calendar-apply"
          />
        </View>
      </Sheet>
    </>
  );
}

const styles = themedStyles(() => ({
  flex: { flex: 1 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  icon: { width: 40, height: 40, borderRadius: concentricRadius(radius.lg, spacing.md), alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brandSurface },
  nav: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  arrow: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceMuted },
  arrowOff: { opacity: 0.35 },
  months: { flexDirection: 'row', gap: spacing.xl },
  legend: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  strike: { textDecorationLine: 'line-through' },
  actions: { flexDirection: 'row', gap: spacing.sm },
}));

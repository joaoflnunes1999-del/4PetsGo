import { useEffect, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { Icon, PopIn, Tappable, Text } from '@/components/ui';
import { dayState, monthGrid, type DayIso, type Range } from '@/features/calendar/calendar';
import { nextTooltipDelay, tooltipHidden } from '@/features/motion/tooltip';
import { tr, useLanguage } from '@/i18n';
import { colors, radius, spacing, themedStyles } from '@/theme';

export const MONTHS_FR = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const WEEK = {
  fr: ['L', 'M', 'M', 'J', 'V', 'S', 'D'],
  pt: ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'],
  en: ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
  es: ['L', 'M', 'X', 'J', 'V', 'S', 'D'],
  de: ['M', 'D', 'M', 'D', 'F', 'S', 'S'],
  nl: ['M', 'D', 'W', 'D', 'V', 'Z', 'Z'],
  it: ['L', 'M', 'M', 'G', 'V', 'S', 'D'],
} as const;

/** `rest`: a weekly day off of the agenda Pro. */
export type DayMark = 'mission' | 'holiday' | 'rest';

type Props = {
  year: number;
  /** 1–12 */
  month: number;
  range?: Range;
  onPressDay: (day: DayIso) => void;
  min?: DayIso;
  max?: DayIso;
  /** Days that cannot be picked (sitter on holiday or on a mission). */
  blocked?: ReadonlySet<DayIso>;
  /** Pet Sitter agenda: days shown as missions or holidays (still tappable unless blocked). */
  marks?: Record<DayIso, DayMark>;
  /** Booking calendar: the sitter's holidays among the blocked days (island icon, founder's request 02/12/2026). */
  holidays?: ReadonlySet<DayIso>;
  /** Agenda Pro: demand in the sitter's area, a bar under the day (1 low … 3 high). */
  heat?: Record<DayIso, 1 | 2 | 3>;
  /** Web, mouse over a day: a small card above it (Pet Sitter agenda: the mission of that day). */
  renderHover?: (day: DayIso) => ReactNode;
  testIDPrefix?: string;
};

/**
 * One month of the calendar (Booking / Airbnb style): Monday-first weeks, the chosen stay drawn as a green band
 * with round ends, unavailable days struck through. Shared by the booking date picker and the Pet Sitter agenda.
 */
export function MonthCalendar({ year, month, range, onPressDay, min, max, blocked, marks, holidays, heat, renderHover, testIDPrefix = 'calendar-day' }: Props) {
  const lang = useLanguage();
  const [hovered, setHovered] = useState<DayIso>();
  // Motion rule 7: the first hover card waits a moment, the next ones (pointer moving along the days) show at once.
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(wait.current), []);
  const hoverIn = (day: DayIso) => {
    clearTimeout(wait.current);
    const delay = nextTooltipDelay();
    if (delay) wait.current = setTimeout(() => setHovered(day), delay);
    else setHovered(day);
  };
  const hoverOut = (day: DayIso) => {
    clearTimeout(wait.current);
    setHovered((h) => {
      if (h !== day) return h;
      tooltipHidden();
      return undefined;
    });
  };
  const popover = hovered && renderHover ? renderHover(hovered) : null;
  const today = new Date().toISOString().slice(0, 10);
  return (
    <View style={styles.month}>
      {/* Only the first letter in capitals (« Dezembro de 2026 », not « Dezembro De 2026 »). */}
      <Text variant="title" align="center" style={styles.monthTitle} raw>
        {capitalize(tr(`${MONTHS_FR[month - 1]} ${year}`, lang))}
      </Text>
      <View style={styles.week}>
        {WEEK[lang].map((d, i) => (
          <Text key={i} variant="caption" color="textMuted" align="center" raw style={styles.cell}>
            {d}
          </Text>
        ))}
      </View>
      {monthGrid(year, month).map((week, r) => (
        <View key={r} style={styles.week}>
          {week.map((day, c) => {
            if (!day) return <View key={c} style={styles.cell} />;
            const st = dayState(day, range, { min, max, blocked });
            const mark = marks?.[day];
            const ends = st.isStart || st.isEnd;
            const band = st.inRange && range?.end && range.end !== range.start;
            const holiday = mark === 'holiday' || (!mark && holidays?.has(day));
            const showPopover = !!popover && hovered === day;
            return (
              <View key={c} style={[styles.cell, showPopover ? styles.cellOnTop : null]}>
                {band ? (
                  <View style={[styles.band, st.isStart ? styles.bandStart : null, st.isEnd ? styles.bandEnd : null]} pointerEvents="none" />
                ) : null}
                <Tappable
                  accessibilityRole="button"
                  accessibilityState={{ disabled: st.disabled && !marks, selected: st.inRange }}
                  accessibilityLabel={day}
                  disabled={st.disabled && !marks}
                  onPress={() => onPressDay(day)}
                  onHoverIn={renderHover ? () => hoverIn(day) : undefined}
                  onHoverOut={renderHover ? () => hoverOut(day) : undefined}
                  hitSlop={0}
                  testID={`${testIDPrefix}-${day}`}
                  style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                    styles.day,
                    mark === 'mission' ? styles.dayMission : mark === 'holiday' ? styles.dayHoliday : mark === 'rest' ? styles.dayRest : null,
                    ends ? styles.dayEnd : null,
                    !ends && hovered && !st.disabled ? styles.dayHover : null,
                    pressed ? styles.pressed : null,
                  ]}>
                  <Text
                    variant={ends || day === today ? 'bodyStrong' : 'body'}
                    raw
                    style={[
                      styles.dayText,
                      ends ? styles.dayTextEnd : mark === 'mission' ? styles.dayTextMission : null,
                      st.disabled && !ends && !mark ? styles.dayTextDisabled : null,
                      st.blocked && !mark ? styles.dayTextBlocked : null,
                    ]}>
                    {Number(day.slice(8))}
                  </Text>
                  {day === today && !ends ? <View style={styles.todayDot} /> : null}
                  {mark === 'mission' ? <Icon name="mci:paw" size={10} color={colors.primary} /> : null}
                  {holiday ? <Icon name="mci:island" size={11} color={colors.textMuted} /> : null}
                  {mark === 'rest' ? <Icon name="mci:sleep" size={10} color={colors.textMuted} /> : null}
                </Tappable>
                {heat?.[day] ? (
                  <View
                    pointerEvents="none"
                    testID={`${testIDPrefix}-heat-${day}`}
                    style={[styles.heat, heat[day] === 3 ? styles.heatHigh : heat[day] === 2 ? styles.heatMid : styles.heatLow]}
                  />
                ) : null}
                {showPopover ? (
                  <PopIn pointerEvents="none" style={[styles.popover, c < 2 ? styles.popoverLeft : c > 4 ? styles.popoverRight : styles.popoverCentre]}>
                    {popover}
                  </PopIn>
                ) : null}
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const CELL = 44;
const POPOVER = 240;
const styles = themedStyles(() => ({
  month: { gap: spacing.xxs, flex: 1, minWidth: 280 },
  monthTitle: { marginBottom: spacing.sm },
  week: { flexDirection: 'row' },
  cell: { flex: 1, height: CELL, alignItems: 'center', justifyContent: 'center' },
  cellOnTop: { zIndex: 10 },
  popover: { position: 'absolute', bottom: CELL - 2, width: POPOVER },
  popoverLeft: { left: 0 },
  popoverRight: { right: 0 },
  popoverCentre: { left: '50%', marginLeft: -POPOVER / 2 },
  band: { position: 'absolute', left: 0, right: 0, top: 4, bottom: 4, backgroundColor: colors.brandSurface },
  bandStart: { left: '50%' },
  bandEnd: { right: '50%' },
  day: { width: CELL - 6, height: CELL - 6, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  dayEnd: { backgroundColor: colors.selected },
  dayHover: { borderWidth: 1.5, borderColor: colors.text },
  dayMission: { backgroundColor: colors.brandSurface },
  dayRest: { backgroundColor: colors.surfaceMuted },
  heat: { position: 'absolute', bottom: 1, width: 18, height: 3, borderRadius: radius.pill },
  heatLow: { backgroundColor: colors.accentSoft },
  heatMid: { backgroundColor: colors.accent, opacity: 0.55 },
  heatHigh: { backgroundColor: colors.accent },
  dayHoliday: { backgroundColor: colors.surfaceMuted, borderWidth: 1.5, borderColor: colors.textSubtle, borderStyle: 'dashed' },
  pressed: { opacity: 0.6 },
  dayText: { color: colors.text },
  dayTextEnd: { color: colors.textInverse },
  dayTextMission: { color: colors.primary },
  dayTextDisabled: { color: colors.textSubtle },
  dayTextBlocked: { textDecorationLine: 'line-through' },
  todayDot: { position: 'absolute', bottom: 4, width: 4, height: 4, borderRadius: 2, backgroundColor: colors.primary },
}));

const capitalize = (s: string) => s.charAt(0).toLocaleUpperCase() + s.slice(1);

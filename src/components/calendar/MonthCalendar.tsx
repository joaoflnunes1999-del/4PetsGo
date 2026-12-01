import { StyleSheet, View } from 'react-native';

import { Icon, Tappable, Text } from '@/components/ui';
import { dayState, monthGrid, type DayIso, type Range } from '@/features/calendar/calendar';
import { useLanguage } from '@/i18n';
import { colors, radius, spacing } from '@/theme';

const MONTHS_FR = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const WEEK = { fr: ['L', 'M', 'M', 'J', 'V', 'S', 'D'], pt: ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'] } as const;

export type DayMark = 'mission' | 'holiday';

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
  testIDPrefix?: string;
};

/**
 * One month of the calendar (Booking / Airbnb style): Monday-first weeks, the chosen stay drawn as a green band
 * with round ends, unavailable days struck through. Shared by the booking date picker and the Pet Sitter agenda.
 */
export function MonthCalendar({ year, month, range, onPressDay, min, max, blocked, marks, testIDPrefix = 'calendar-day' }: Props) {
  const lang = useLanguage();
  const today = new Date().toISOString().slice(0, 10);
  return (
    <View style={styles.month}>
      <Text variant="title" align="center" style={styles.monthTitle}>
        {`${MONTHS_FR[month - 1]} ${year}`}
      </Text>
      <View style={styles.week}>
        {WEEK[lang === 'pt' ? 'pt' : 'fr'].map((d, i) => (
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
            return (
              <View key={c} style={styles.cell}>
                {band ? (
                  <View style={[styles.band, st.isStart ? styles.bandStart : null, st.isEnd ? styles.bandEnd : null]} pointerEvents="none" />
                ) : null}
                <Tappable
                  accessibilityRole="button"
                  accessibilityState={{ disabled: st.disabled && !marks, selected: st.inRange }}
                  accessibilityLabel={day}
                  disabled={st.disabled && !marks}
                  onPress={() => onPressDay(day)}
                  hitSlop={0}
                  testID={`${testIDPrefix}-${day}`}
                  style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [
                    styles.day,
                    mark === 'mission' ? styles.dayMission : mark === 'holiday' ? styles.dayHoliday : null,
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
                </Tappable>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const CELL = 44;
const styles = StyleSheet.create({
  month: { gap: spacing.xxs, flex: 1, minWidth: 280 },
  monthTitle: { marginBottom: spacing.sm, textTransform: 'capitalize' },
  week: { flexDirection: 'row' },
  cell: { flex: 1, height: CELL, alignItems: 'center', justifyContent: 'center' },
  band: { position: 'absolute', left: 0, right: 0, top: 4, bottom: 4, backgroundColor: colors.brandSurface },
  bandStart: { left: '50%' },
  bandEnd: { right: '50%' },
  day: { width: CELL - 6, height: CELL - 6, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  dayEnd: { backgroundColor: colors.action },
  dayHover: { borderWidth: 1.5, borderColor: colors.text },
  dayMission: { backgroundColor: colors.brandSurface },
  dayHoliday: { backgroundColor: colors.surfaceMuted, borderWidth: 1.5, borderColor: colors.textSubtle, borderStyle: 'dashed' },
  pressed: { opacity: 0.6 },
  dayText: { color: colors.text },
  dayTextEnd: { color: colors.textInverse },
  dayTextMission: { color: colors.primary },
  dayTextDisabled: { color: colors.textSubtle },
  dayTextBlocked: { textDecorationLine: 'line-through' },
  todayDot: { position: 'absolute', bottom: 4, width: 4, height: 4, borderRadius: 2, backgroundColor: colors.primary },
});

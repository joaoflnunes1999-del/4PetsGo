import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { MONTHS_FR, WEEK } from '@/components/calendar/MonthCalendar';
import { ClubBadge } from '@/components/club/ClubBadge';
import { ClubLocked } from '@/components/club/ClubLocked';
import { SitterAvatar } from '@/components/sitters/SitterAvatar';
import { Button, Card, Chip, EmptyState, Icon, Screen, Tappable, Text } from '@/components/ui';
import type { ServiceType, SitterProfile } from '@/domain/types';
import { petSizes } from '@/features/booking/requestPricing';
import { daysOf, monthGrid, rangeLength, selectDay, shiftMonth, type Range } from '@/features/calendar/calendar';
import { isClubActive } from '@/features/club/club';
import { bestPeriods, blockedBySitter, freeCounts, freeLevel, matchSitters, plannerSitters, PLANNER_HORIZON_DAYS } from '@/features/club/planner';
import { distanceKm, formatDistance } from '@/features/sitters/geo';
import { sitterPlaceName } from '@/features/sitters/cities';
import { tr, useLanguage } from '@/i18n';
import { formatDay, toIsoDay } from '@/lib/dates';
import { useSittersOnOpen } from '@/lib/useSittersOnOpen';
import { allSitters, useAppStore } from '@/store/useAppStore';
import { useSearchStore } from '@/store/useSearchStore';
import { colors, radius, spacing, themedStyles } from '@/theme';
import { speciesIcon } from '@/features/pets/species';

const PERKS = [
  'L’agenda de tous les Pet Sitters près de chez vous',
  'Vos meilleures périodes en un coup d’œil',
  'Les Pet Sitters libres sur toute votre période',
  '5 fois moins de frais (2 % au lieu de 10 %)',
];
const SERVICES: { id: ServiceType; label: string }[] = [
  { id: 'boarding', label: 'Garde' },
  { id: 'homeVisits', label: 'Visite' },
  { id: 'dogWalking', label: 'Promenade' },
];
const LENGTHS = [3, 7, 14];
const capitalize = (s: string) => s.charAt(0).toLocaleUpperCase() + s.slice(1);

/**
 * « Planifier mes vacances » (Owner Club, founder's request, 06/12/2026): the agendas of the Pet Sitters around the
 * member, before they choose their holiday dates. How many are free each day, who is free for the whole period
 * (« Match ») with a request ready to send, and the best periods for a given length. A non-member sees the tool
 * greyed behind the Club card.
 */
export function PlannerScreen({ asTab }: { asTab?: boolean }) {
  useSittersOnOpen();
  const frame = asTab ? { hero: { title: 'Planifier mes vacances', right: <ClubBadge /> } } : { back: true, title: 'Planifier mes vacances', headerRight: <ClubBadge /> };
  const owner = useAppStore((s) => s.owner);
  const pets = useAppStore((s) => s.pets);
  const mySitter = useAppStore((s) => s.mySitter);
  const remote = useAppStore((s) => s.remoteSitters);
  useAppStore((s) => s.remoteLoads);
  const favorites = useAppStore((s) => s.favoriteSitterIds);
  const member = isClubActive(owner);

  if (!owner) {
    return (
      <Screen {...frame}>
        <EmptyState icon="calendar" title="Planifier mes vacances" body="Réservé aux propriétaires d’animaux." />
      </Screen>
    );
  }
  if (!member) {
    return (
      <Screen {...frame}>
        <ClubLocked
          title="Choisissez vos dates là où vos Pet Sitters sont libres"
          perks={PERKS}
          preview={<Planner sitters={allSitters(mySitter, remote)} pets={pets} favorites={favorites} origin={owner.location} preview />}
          testID="planner-locked"
        />
      </Screen>
    );
  }
  return (
    <Screen {...frame}>
      <Text variant="callout" color="textMuted" testID="planner">
        Voyez quand les Pet Sitters près de chez vous sont libres, avant de réserver vos billets.
      </Text>
      <Planner sitters={allSitters(mySitter, remote)} pets={pets} favorites={favorites} origin={owner.location} />
    </Screen>
  );
}

type PlannerProps = {
  sitters: SitterProfile[];
  pets: ReturnType<typeof useAppStore.getState>['pets'];
  favorites: string[];
  origin?: { lat: number; lng: number };
  /** Greyed preview for a non-member: nothing to press. */
  preview?: boolean;
};

function Planner({ sitters, pets, favorites, origin, preview }: PlannerProps) {
  const lang = useLanguage();
  const today = toIsoDay(new Date());
  const [service, setService] = useState<ServiceType>('boarding');
  const eligiblePets = pets.filter((p) => service !== 'dogWalking' || p.species === 'dog');
  const [petIds, setPetIds] = useState<string[]>(() => pets.slice(0, 1).map((p) => p.id));
  const chosen = eligiblePets.filter((p) => petIds.includes(p.id));
  const [length, setLength] = useState(7);
  const [range, setRange] = useState<Range>();
  const [cursor, setCursor] = useState(() => ({ year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) }));

  // Memoised by the React Compiler.
  const compared = plannerSitters(sitters, { service, species: [...new Set(chosen.map((p) => p.species))], sizes: petSizes(chosen), origin, favorites });
  const blocked = blockedBySitter(compared, { service }, today);
  const counts = freeCounts(blocked, today, PLANNER_HORIZON_DAYS + 31, today);
  const best = bestPeriods(blocked, service === 'dogWalking' ? 1 : length, today);
  const days = range ? daysOf(range.start, range.end ?? range.start) : [];
  const matchIds = range ? matchSitters(blocked, days, today) : [];
  const matched = matchIds.map((id) => compared.find((s) => s.id === id)!).filter(Boolean);

  const firstMonth = { year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) };
  const lastMonth = shiftMonth(firstMonth.year, firstMonth.month, 5);
  const atStart = cursor.year === firstMonth.year && cursor.month === firstMonth.month;
  const atEnd = cursor.year === lastMonth.year && cursor.month === lastMonth.month;

  const ask = (ids: string[]) => {
    if (!range) return;
    const search = useSearchStore.getState();
    search.set({ service, petIds: chosen.map((p) => p.id), startDate: range.start, days: service === 'dogWalking' ? 1 : rangeLength(range) });
    search.set({ selectedSitterIds: ids });
    router.push('/request/new');
  };
  const pickPeriod = (start: string, end: string) => {
    setRange({ start, end });
    setCursor({ year: Number(start.slice(0, 4)), month: Number(start.slice(5, 7)) });
  };

  return (
    <View style={styles.planner}>
      <Card style={styles.gap}>
        <Text variant="label" color="textMuted">
          Pet Sitters comparés
        </Text>
        <View style={styles.avatars}>
          {compared.slice(0, 6).map((s, i) => (
            <View key={s.id} style={[styles.avatar, i > 0 && styles.avatarOverlap]}>
              <SitterAvatar sitter={s} size={34} />
            </View>
          ))}
          <Text variant="callout" style={styles.flex} testID="planner-compared">
            {compared.length
              ? tr('{0} Pet Sitter{1} · favoris et proches', lang).replace('{0}', String(compared.length)).replace('{1}', compared.length > 1 ? 's' : '')
              : 'Aucun Pet Sitter pour ce service près de chez vous'}
          </Text>
        </View>
        <View style={styles.chips}>
          {SERVICES.map((s) => (
            <Chip
              key={s.id}
              label={s.label}
              selected={service === s.id}
              onPress={() => {
                setService(s.id);
                setRange(undefined);
              }}
              testID={`planner-service-${s.id}`}
            />
          ))}
          {eligiblePets.map((p) => (
            <Chip
              key={p.id}
              label={p.name}
              icon={speciesIcon(p.species)}
              selected={petIds.includes(p.id)}
              onPress={() => setPetIds((ids) => (ids.includes(p.id) ? ids.filter((x) => x !== p.id) : [...ids, p.id]))}
              testID={`planner-pet-${p.id}`}
            />
          ))}
        </View>
      </Card>

      <Card style={styles.gap}>
        <View style={styles.monthRow}>
          <Tappable accessibilityRole="button" accessibilityLabel="Mois précédent" disabled={atStart} onPress={() => setCursor(shiftMonth(cursor.year, cursor.month, -1))} style={styles.arrow} testID="planner-prev">
            <Icon name="chevron-left" size={22} color={atStart ? 'textSubtle' : 'primary'} />
          </Tappable>
          <Text variant="title" raw>
            {capitalize(tr(`${MONTHS_FR[cursor.month - 1]} ${cursor.year}`, lang))}
          </Text>
          <Tappable accessibilityRole="button" accessibilityLabel="Mois suivant" disabled={atEnd} onPress={() => setCursor(shiftMonth(cursor.year, cursor.month, 1))} style={styles.arrow} testID="planner-next">
            <Icon name="chevron-right" size={22} color={atEnd ? 'textSubtle' : 'primary'} />
          </Tappable>
        </View>
        <View style={styles.week}>
          {WEEK[lang].map((d, i) => (
            <Text key={i} variant="caption" color="textMuted" align="center" raw style={styles.cell}>
              {d}
            </Text>
          ))}
        </View>
        {monthGrid(cursor.year, cursor.month).map((week, r) => (
          <View key={r} style={styles.week}>
            {week.map((day, c) => {
              if (!day) return <View key={c} style={styles.cell} />;
              const past = day < today;
              const free = counts[day] ?? 0;
              const level = freeLevel(free, compared.length);
              const inRange = !!range && day >= range.start && day <= (range.end ?? range.start);
              const end = !!range && (day === range.start || day === (range.end ?? range.start));
              return (
                <View key={c} style={styles.cell}>
                  <Tappable
                    accessibilityRole="button"
                    accessibilityLabel={`${day} · ${free}`}
                    accessibilityState={{ disabled: past, selected: inRange }}
                    disabled={past || preview}
                    hitSlop={0}
                    onPress={() => setRange((cur) => selectDay(cur, day, { single: service === 'dogWalking', maxDays: 60 }))}
                    testID={`planner-day-${day}`}
                    style={[styles.day, past ? styles.dayPast : LEVEL_STYLE[level], inRange && styles.dayIn, end && styles.dayEnd]}>
                    <Text variant="callout" raw style={[styles.dayNum, end && styles.dayTextEnd, past && styles.dayTextPast]}>
                      {Number(day.slice(8))}
                    </Text>
                    {!past ? (
                      <Text variant="caption" raw style={[styles.dayFree, end && styles.dayTextEnd]}>
                        {free}
                      </Text>
                    ) : null}
                  </Tappable>
                </View>
              );
            })}
          </View>
        ))}
        <View style={styles.legend}>
          {[0, 1, 2, 3].map((l) => (
            <View key={l} style={styles.legendItem}>
              <View style={[styles.legendSwatch, LEVEL_STYLE[l as 0 | 1 | 2 | 3]]} />
            </View>
          ))}
          <Text variant="caption" color="textMuted" style={styles.flex}>
            Moins → plus de Pet Sitters libres. Touchez le premier puis le dernier jour.
          </Text>
        </View>
      </Card>

      {range ? (
        <Card style={styles.gap} testID="planner-match">
          <Text variant="bodyStrong" raw>
            {`${tr(formatDay(range.start), lang)}${range.end && range.end !== range.start ? ` → ${tr(formatDay(range.end), lang)}` : ''} · ${rangeLength(range)} ${tr(rangeLength(range) > 1 ? 'jours' : 'jour', lang)}`}
          </Text>
          {matched.length ? (
            <>
              <View style={styles.matchPill}>
                <Icon name="heart" size={14} color="textInverse" />
                <Text variant="callout" color="textInverse" style={styles.bold} testID="planner-match-count">
                  {tr('Match avec {0} Pet Sitter{1}', lang).replace('{0}', String(matched.length)).replace('{1}', matched.length > 1 ? 's' : '')}
                </Text>
              </View>
              <Text variant="caption" color="textMuted">
                Libres tous les jours de votre période :
              </Text>
              {matched.map((s) => (
                <View key={s.id} style={styles.sitterRow}>
                  <Tappable accessibilityRole="link" accessibilityLabel={s.firstName} onPress={() => router.push({ pathname: '/sitter/[id]', params: { id: s.id } })} style={styles.sitterInfo}>
                    <SitterAvatar sitter={s} size={44} />
                    <View style={styles.flex}>
                      <Text variant="bodyStrong" raw>
                        {s.firstName}
                      </Text>
                      <Text variant="caption" color="textMuted" raw>
                        {[sitterPlaceName(s), origin ? formatDistance(distanceKm(origin, s.location)) : null, s.rating != null && s.reviewCount ? `★ ${s.rating.toFixed(1).replace('.', ',')}` : null].filter(Boolean).join(' · ')}
                      </Text>
                    </View>
                  </Tappable>
                  <Button label="Demander" size="sm" onPress={() => ask([s.id])} testID={`planner-ask-${s.id}`} />
                </View>
              ))}
              {matched.length > 1 ? (
                <Button
                  label={tr('Envoyer ma demande aux {0}', lang).replace('{0}', String(matched.length))}
                  onPress={() => ask(matched.slice(0, 10).map((s) => s.id))}
                  testID="planner-ask-all"
                />
              ) : null}
            </>
          ) : (
            <Text variant="callout" color="textMuted" testID="planner-no-match">
              Aucun Pet Sitter n’est libre sur toute cette période. Essayez une des meilleures périodes ci-dessous.
            </Text>
          )}
        </Card>
      ) : null}

      {service !== 'dogWalking' ? (
        <Card style={styles.gap} testID="planner-best">
          <Text variant="label" color="textMuted">
            Vos meilleures périodes
          </Text>
          <View style={styles.chips}>
            {LENGTHS.map((n) => (
              <Chip key={n} label={tr('{0} jours', lang).replace('{0}', String(n))} selected={length === n} onPress={() => setLength(n)} testID={`planner-length-${n}`} />
            ))}
          </View>
          {best.length ? (
            best.map((p) => (
              <Tappable key={p.start} accessibilityRole="button" accessibilityLabel={`${p.start} ${p.end}`} onPress={() => pickPeriod(p.start, p.end)} style={styles.bestRow} testID={`planner-best-${p.start}`}>
                <Text variant="bodyStrong" raw style={styles.flex}>
                  {`${tr(formatDay(p.start), lang)} → ${tr(formatDay(p.end), lang)}`}
                </Text>
                <View style={styles.freePill}>
                  <Text variant="caption" color="primary" style={styles.bold}>
                    {tr('{0} Pet Sitter{1} libre{1}', lang).replaceAll('{0}', String(p.free)).replaceAll('{1}', p.free > 1 ? 's' : '')}
                  </Text>
                </View>
              </Tappable>
            ))
          ) : (
            <Text variant="callout" color="textMuted">
              Aucune période libre pour l’instant avec ces Pet Sitters.
            </Text>
          )}
        </Card>
      ) : null}
    </View>
  );
}

const styles = themedStyles(() => ({
  planner: { gap: spacing.md },
  gap: { gap: spacing.sm },
  flex: { flex: 1 },
  bold: { fontWeight: '700' },
  avatars: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  avatar: { borderRadius: radius.pill, borderWidth: 2, borderColor: colors.surface },
  avatarOverlap: { marginLeft: -spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  week: { flexDirection: 'row' },
  cell: { flex: 1, padding: 2 },
  day: { height: 44, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  dayPast: { backgroundColor: 'transparent' },
  dayIn: { borderWidth: 2, borderColor: colors.primary },
  dayEnd: { backgroundColor: colors.primary },
  dayNum: { fontWeight: '600' },
  dayFree: { fontSize: 10, lineHeight: 12, fontWeight: '800', opacity: 0.75 },
  dayTextEnd: { color: colors.textInverse, opacity: 1 },
  dayTextPast: { color: colors.textSubtle },
  legend: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.xs },
  legendItem: { flexDirection: 'row' },
  legendSwatch: { width: 14, height: 14, borderRadius: 4 },
  matchPill: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: spacing.xs, backgroundColor: colors.primary, borderRadius: radius.pill, paddingVertical: spacing.xxs, paddingHorizontal: spacing.md },
  sitterRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs },
  sitterInfo: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  bestRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  freePill: { backgroundColor: colors.primarySoft, borderRadius: radius.pill, paddingVertical: spacing.xxs, paddingHorizontal: spacing.sm },
}));

const LEVEL_STYLE = themedStyles(() => ({
  0: { backgroundColor: colors.surfaceMuted },
  1: { backgroundColor: colors.plannerFree1 },
  2: { backgroundColor: colors.plannerFree2 },
  3: { backgroundColor: colors.plannerFree3 },
}));

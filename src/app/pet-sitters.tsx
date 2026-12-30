import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';

import { SiteIsland, useIslandSpace } from '@/components/site/SiteIsland';
import { ProBadge } from '@/components/pro/ProBadge';
import { Rating } from '@/components/sitters/Rating';
import { SitterAvatar } from '@/components/sitters/SitterAvatar';
import { AddressPicker, type PickedPlace } from '@/components/onboarding/AddressPicker';
import { DateField } from '@/components/calendar/DateField';
import { Button, Card, EmptyState, Icon, Screen, LoadingReveal, Sheet, SkeletonCard, Tappable, Text } from '@/components/ui';
import type { GeoPoint, ServiceType } from '@/domain/types';
import { CITIES, sitterPlaceName } from '@/features/sitters/cities';
import { nearestCity } from '@/features/location/map';
import { DEMO_SITTERS } from '@/features/sitters/demoSitters';
import { SERVICE_NAMES } from '@/features/sitters/facts';
import { formatDistance } from '@/features/sitters/geo';
import { datesParam, linkDates, nearParam, placeName, placeParam, roundNear, type NearPoint } from '@/features/sitters/placeLink';
import { demoCards, memberSearchHref, postalParam, serviceParam, type PublicSitterCard } from '@/features/sitters/publicSearch';
import { ISLAND_START, nextIslandScroll } from '@/features/site/islandCompact';
import { formatDay, toIsoDay } from '@/lib/dates';
import { locateAddress } from '@/lib/ownerLocation';
import { fetchPublicSitters } from '@/lib/remote';
import { supabase } from '@/lib/supabase';
import { useAppStore } from '@/store/useAppStore';
import { colors, concentricRadius, layout, radius, shadow, spacing, themedStyles } from '@/theme';

const SERVICES = [
  { value: 'boarding', label: 'Garde' },
  { value: 'homeVisits', label: 'Visite' },
  { value: 'dogWalking', label: 'Promenade' },
] as const;

type Found = { at: GeoPoint; place: string };

/** The place of a link from the site (rounded position and its name) as the address field's chosen place. */
function linkPlace(at: NearPoint, place: string): PickedPlace {
  return { ok: true, location: { ...at, source: place ? 'address' : 'gps', label: place || 'Ma position', town: place || undefined }, cityId: nearestCity(at, CITIES).id };
}

/** What the visitors' page searches with: a position rounded to about 1 km and the place's name, never the street. */
function foundOf(p: PickedPlace): Found {
  const name = p.address ? placeName(p.address) : '';
  return { at: roundNear(p.location), place: name || p.location.town || (p.location.source === 'gps' ? '' : p.location.label) };
}

/**
 * Visitors' search (founder's decision of 10/12/2026): the site's form (service + address, 30/12/2026) opens this page
 * without an account. Cards: photo, first name, Pro badge, town, approximate distance, rating, reviews and the latest
 * review; never the level, Paw Points or prices. Opening a Pet Sitter asks to create an account or sign in. A signed-in
 * Owner goes straight to their own search with the same place and service. The place comes as `near` (rounded) and
 * `place`, or as a postal code alone (`cp`); here the same address field as the sign-up, with its suggestions.
 */
export default function PublicSitters() {
  const params = useLocalSearchParams<{ cp?: string; near?: string; place?: string; service?: string; start?: string; end?: string }>();
  const role = useAppStore((s) => s.role);
  const [linkNear] = useState(() => nearParam(params.near));
  const [linkCp] = useState(() => (linkNear ? '' : postalParam(params.cp)));
  const [picked, setPicked] = useState<PickedPlace | undefined>(() => (linkNear ? linkPlace(linkNear, placeParam(params.place)) : undefined));
  const [linkError, setLinkError] = useState<string>();
  const [service, setService] = useState<ServiceType>(serviceParam(params.service) ?? 'boarding');
  // The dates chosen on the site (first and last day): only the Pet Sitters free on those days are listed.
  const [dates, setDates] = useState(() => datesParam(params.start, params.end, toIsoDay(new Date())));
  const [attempt, setAttempt] = useState(0);
  const [chosen, setChosen] = useState<PublicSitterCard>();
  const islandSpace = useIslandSpace();
  // The island folds while the visitor reads down the list, like on the site's home page.
  const islandScroll = useRef(ISLAND_START);
  const [compact, setCompact] = useState(false);
  const onScrollY = (y: number, maxY: number) => {
    islandScroll.current = nextIslandScroll(islandScroll.current, y, maxY);
    if (islandScroll.current.compact !== compact) setCompact(islandScroll.current.compact);
  };
  const [loaded, setLoaded] = useState<{ key: string; cards?: PublicSitterCard[]; failed?: boolean }>();
  const found = useMemo(() => (picked ? foundOf(picked) : undefined), [picked]);

  useEffect(() => {
    if (role !== 'owner') return;
    const when = linkDates(dates);
    router.replace(memberSearchHref(found ? { service, near: found.at, place: found.place, ...when } : { service, cp: linkCp, ...when }) as Href);
  }, [role, found, service, linkCp, dates]);

  // A postal code alone from the site → its town and position (official directories, through 4petsgo.com).
  useEffect(() => {
    let alive = true;
    if (linkCp) {
      locateAddress('', linkCp).then((r) => {
        if (!alive) return;
        if (r.ok) setPicked(r);
        else setLinkError(r.error);
      });
    }
    return () => {
      alive = false;
    };
  }, [linkCp]);
  const waiting = !!linkCp && !picked && !linkError;

  // A walk is one day, whatever the length of the stay chosen for another service.
  const span = dates ? { startDate: dates.startDate, days: service === 'dogWalking' ? 1 : dates.days } : undefined;
  const key = found ? `${found.at.lat},${found.at.lng},${service},${span?.startDate ?? ''},${span?.days ?? ''},${attempt}` : '';
  useEffect(() => {
    let alive = true;
    if (found) {
      const load = supabase ? fetchPublicSitters(found.at, service, span) : Promise.resolve(demoCards(DEMO_SITTERS, found.at, service, new Date()));
      load.then((c) => alive && setLoaded({ key, cards: c })).catch(() => alive && setLoaded({ key, failed: true }));
    }
    return () => {
      alive = false;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` names the service, place and dates.
  }, [key]);
  const cards = loaded?.key === key ? loaded.cards : undefined;
  const failed = loaded?.key === key && !!loaded.failed;

  const choose = (p: PickedPlace | undefined) => {
    setPicked(p);
    setLinkError(undefined);
  };
  // The sheet closes first: it must never stay over the next screen.
  const go = (href: string) => {
    setChosen(undefined);
    router.push(href as Href);
  };
  const signup = () => go('/onboarding/owner');
  const signin = () => go('/welcome?signin=1');

  return (
    <View style={styles.root}>
    <Screen edgeTop={false} onScrollY={onScrollY}>
      <View style={{ height: islandSpace }} />
      <Card style={styles.form}>
        <View style={styles.track} accessibilityRole="tablist">
          {SERVICES.map((s) => {
            const on = service === s.value;
            return (
              <Tappable
                key={s.value}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                accessibilityLabel={s.label}
                onPress={() => setService(s.value)}
                style={[styles.segment, on ? styles.segmentOn : null]}
                testID={`public-service-${s.value}`}>
                <View style={styles.segmentIcon}>
                  <Icon name={SERVICE_NAMES[s.value].icon} size={20} color={on ? 'primary' : 'textMuted'} />
                </View>
                <Text variant="label" color={on ? 'primary' : 'textMuted'}>
                  {s.label}
                </Text>
              </Tappable>
            );
          })}
        </View>
        <AddressPicker value={picked} onChange={choose} />
        {dates ? (
          <View style={styles.dates}>
            <DateField
              startDate={dates.startDate}
              days={dates.days}
              single={service === 'dogWalking'}
              onChange={(d, n) => setDates(service === 'dogWalking' ? { startDate: d, days: 1 } : { startDate: d, days: n })}
              testID="public-dates"
            />
            <Tappable accessibilityRole="button" onPress={() => setDates(undefined)} style={styles.clearDates} testID="public-dates-clear">
              <Text variant="label" color="primary">
                Toutes les dates
              </Text>
            </Tappable>
          </View>
        ) : null}
        {linkError ? (
          <Text variant="caption" color="danger" testID="public-postal-error">
            {linkError}
          </Text>
        ) : null}
      </Card>

      {!found && !waiting ? (
        <EmptyState icon="map-pin" title="Où cherchez-vous ?" body="Indiquez votre adresse pour voir les Pet Sitters près de chez vous." />
      ) : failed ? (
        <EmptyState icon="wifi-off" title="Connexion impossible" body="Vérifiez votre connexion internet, puis réessayez.">
          <Button label="Réessayer" icon="refresh-cw" onPress={() => setAttempt((n) => n + 1)} testID="public-retry" />
        </EmptyState>
      ) : (
        <LoadingReveal loading={!cards || !found} skeleton={SITTER_SKELETON} style={styles.list} testID="public-loading">
          {cards && found ? (
        <>
          <View style={styles.heading}>
            <Text variant="displayS" testID="public-count">
              {`${cards.length} Pet Sitter${cards.length > 1 ? 's' : ''}`}
            </Text>
            <View style={styles.placeRow}>
              <View style={styles.placeIcon}>
                <Icon name="map-pin" size={14} color="textMuted" />
              </View>
              <Text variant="callout" color="textMuted" style={styles.placeText} testID="public-place">
                {found.place ? `près de ${found.place}` : 'près de chez vous'}
              </Text>
            </View>
          </View>
          {cards.length === 0 ? (
            <EmptyState icon="users" title="Pas encore de Pet Sitter ici" body="Créez votre compte : vous serez parmi les premiers à trouver un Pet Sitter près de chez vous.">
              <Button label="Créer un compte" onPress={signup} testID="public-empty-signup" />
            </EmptyState>
          ) : (
            cards.map((c) => <PublicCard key={c.id} card={c} onPress={() => setChosen(c)} />)
          )}
          {cards.length ? (
            <Text variant="caption" color="textMuted" style={styles.note}>
              Distances approximatives : la position exacte d’un Pet Sitter n’est jamais affichée.
            </Text>
          ) : null}
        </>
          ) : null}
        </LoadingReveal>
      )}

      <Sheet visible={!!chosen} onClose={() => setChosen(undefined)} title={chosen ? `Contacter ${chosen.firstName}` : ''}>
        <Text variant="body" color="textMuted">
          Créez votre compte gratuit pour voir son profil complet et lui envoyer une demande. Le prix se fixe ensemble.
        </Text>
        <Button label="Créer un compte" onPress={signup} testID="public-sheet-signup" />
        <Button label="Me connecter" variant="secondary" onPress={signin} testID="public-sheet-signin" />
      </Sheet>
    </Screen>
    <SiteIsland compact={compact} onNavigate={() => setChosen(undefined)} />
    </View>
  );
}

/** The shape of four Pet Sitter cards: photo, name, place, rating. */
const SITTER_SKELETON = (
  <>
    {[0, 1, 2, 3].map((i) => (
      <SkeletonCard key={i} avatar lines={['40%', '60%', '30%']} />
    ))}
  </>
);

function PublicCard({ card, onPress }: { card: PublicSitterCard; onPress: () => void }) {
  return (
    <Card onPress={onPress} style={styles.card} testID={`public-card-${card.id}`} accessibilityLabel={`Profil de ${card.firstName}`}>
      <View style={styles.row}>
        <SitterAvatar sitter={card} size={64} />
        <View style={styles.body}>
          <View style={styles.nameRow}>
            <Text variant="displayS" raw>
              {card.firstName}
            </Text>
            {card.pro ? <ProBadge testID={`public-pro-${card.id}`} /> : null}
          </View>
          <Text variant="caption" color="textMuted">
            {`${sitterPlaceName(card)} · ${formatDistance(card.distanceKm)}`}
          </Text>
          <Rating sitter={card} />
        </View>
        <Icon name="chevron-right" size={18} color="textSubtle" />
      </View>
      <View style={styles.services}>
        {card.services.map((s) => (
          <View key={s} style={styles.tag}>
            <Icon name={SERVICE_NAMES[s].icon} size={14} color="primary" />
            <Text variant="caption">{SERVICE_NAMES[s].title}</Text>
          </View>
        ))}
      </View>
      {card.review ? (
        <View style={styles.review}>
          <Text variant="callout" raw numberOfLines={3}>
            « {card.review.comment} »
          </Text>
          <Text variant="caption" color="textMuted">
            {`Avis publié le ${formatDay(card.review.at.slice(0, 10))}`}
          </Text>
        </View>
      ) : null}
    </Card>
  );
}

const styles = themedStyles(() => ({
  root: { flex: 1 },
  form: { gap: spacing.md },
  track: { flexDirection: 'row', gap: spacing.xxs, padding: spacing.xxs, borderRadius: concentricRadius(radius.lg, spacing.lg), backgroundColor: colors.surfaceMuted },
  segment: { flex: 1, alignItems: 'center', gap: spacing.xxs, paddingVertical: spacing.sm, borderRadius: concentricRadius(concentricRadius(radius.lg, spacing.lg), spacing.xxs)},
  segmentIcon: { height: 24, justifyContent: 'center', alignItems: 'center' },
  segmentOn: { backgroundColor: colors.surface, ...shadow.card },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
  card: { gap: spacing.md },
  body: { flex: 1, gap: spacing.xxs },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' },
  services: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  tag: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs, backgroundColor: colors.brandSurface, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs },
  review: { gap: spacing.xxs, borderLeftWidth: 3, borderLeftColor: colors.accent, paddingLeft: spacing.sm },
  note: { textAlign: 'center' },
  heading: { gap: spacing.xxs },
  list: { gap: layout.sectionGap },
  placeRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xxs },
  placeIcon: { marginTop: 3 },
  placeText: { flexShrink: 1 },
  dates: { gap: spacing.xs },
  clearDates: { alignSelf: 'flex-start', paddingVertical: spacing.xxs },
}));

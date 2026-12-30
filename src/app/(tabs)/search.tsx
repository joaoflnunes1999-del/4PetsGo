import { BlurView } from 'expo-blur';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View, type GestureResponderEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DateField } from '@/components/calendar/DateField';
import { LocationSheet } from '@/components/map/LocationSheet';
import { SitterMap } from '@/components/map/SitterMap';
import { SitterMapCard } from '@/components/map/SitterMapCard';
import { SitterCard } from '@/components/sitters/SitterCard';
import { openFromPress } from '@/components/motion/ExpandHost';
import { Button, Chip, ElasticScrollView, EmptyState, Icon, Screen, Sheet, Stepper, Tappable, Text, useTabBarSpace, ConcentricView } from '@/components/ui';
import type { GeoPoint, OwnerLocation, ServiceType } from '@/domain/types';
import { petSizes } from '@/features/booking/requestPricing';
import { currencyFor } from '@/features/pricing/pricing';
import { averageRecentPrice } from '@/features/sitters/averagePrice';
import { CITIES, getCity } from '@/features/sitters/cities';
import { distanceKm, formatDistance } from '@/features/sitters/geo';
import {
  DISTANCE_CHOICES,
  PRICE_CHOICES,
  RATING_CHOICES,
  activeFilterCount,
  applyMapFilters,
  type MapFilters,
} from '@/features/sitters/mapFilters';
import { areaChanged, nearestCity } from '@/features/location/map';
import { datesCovered, firstStartWith, rankSitters } from '@/features/sitters/ranking';
import { featureProSitters } from '@/features/pro/pro';
import { formatRange, toIsoDay } from '@/lib/dates';
import { deviceCountry } from '@/lib/deviceRegion';
import { locateAddress, locateWithGps } from '@/lib/ownerLocation';
import { postalParam, serviceParam } from '@/features/sitters/publicSearch';
import { datesParam, nearParam, placeParam } from '@/features/sitters/placeLink';
import { prefetchImages } from '@/lib/prefetch';
import { noteSitterViews } from '@/store/sitterViews';
import { useSittersOnOpen } from '@/lib/useSittersOnOpen';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { allSitters, useAppStore } from '@/store/useAppStore';
import { useSearchStore } from '@/store/useSearchStore';
import { colors, layout, radius, shadow, spacing, themedStyles } from '@/theme';
import { toggleFavorite } from '@/store/favorites';
import { speciesIcon } from '@/features/pets/species';
import { blockTabSwipe } from '@/components/navigation/TabSwipe';

const SERVICE_TABS = [
  { value: 'boarding', label: 'Garde', icon: 'home' },
  { value: 'homeVisits', label: 'Visite', icon: 'key' },
  { value: 'dogWalking', label: 'Promenade', icon: 'walk' },
] as const;

const SERVICE_HINT: Record<ServiceType, string> = {
  boarding: 'Votre animal est accueilli chez le Pet Sitter.',
  homeVisits: 'Le Pet Sitter passe chez vous : frais de déplacement calculés automatiquement, prix négociable.',
  dogWalking: 'Promenades : frais de déplacement calculés automatiquement, prix négociable.',
};

/**
 * Search: a map of nearby Pet Sitters by default (founder's mock-up of 30/11/2026), or the ranked list
 * used to send one request to several sitters. The map needs the owner's position (GPS) or address;
 * until then it is blurred behind a prompt.
 */
export default function SearchTab() {
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  // Web app on a computer: the results list sits beside the map (Airbnb-like); phone and tablet keep the toggle.
  const split = useBreakpoint() === 'desktop';
  const owner = useAppStore((s) => s.owner);
  const pets = useAppStore((s) => s.pets);
  const mySitter = useAppStore((s) => s.mySitter);
  const remoteSitters = useAppStore((s) => s.remoteSitters);
  const favorites = useAppStore((s) => s.favoriteSitterIds);
  const { service, petIds, startDate, days, selectedSitterIds, filters, set, toggleSitter } = useSearchStore();
  const setFilters = (patch: Partial<MapFilters>) => useSearchStore.setState({ filters: { ...filters, ...patch } });
  // "Rechercher dans cette zone": the searched area (after a move) and the area currently on screen.
  const [area, setArea] = useState<{ center: GeoPoint; radiusKm: number }>();
  const [visible, setVisible] = useState<{ center: GeoPoint; radiusKm: number }>();
  const [view, setView] = useState<'map' | 'list'>('map');
  const [selectedId, setSelectedId] = useState<string>();
  const [locationOpen, setLocationOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [moreFilters, setMoreFilters] = useState(false);
  const [gpsBusy, setGpsBusy] = useState(false);
  const [gpsError, setGpsError] = useState<string>();
  // Bumped whenever the owner sets a position, so the map recentres even on the same address.
  const [mapEpoch, setMapEpoch] = useState(0);

  const eligiblePets = pets.filter((p) => service !== 'dogWalking' || p.species === 'dog');
  const chosenIds = petIds.filter((id) => eligiblePets.some((p) => p.id === id));
  const effectiveIds = chosenIds.length ? chosenIds : eligiblePets.slice(0, 1).map((p) => p.id);
  const chosen = pets.filter((p) => effectiveIds.includes(p.id));
  const city = owner ? getCity(owner.cityId) : undefined;
  const country = city?.country ?? deviceCountry();
  const home = owner?.location ?? city;
  const origin = area?.center ?? home;
  const size = petSizes(chosen)[0];

  const span = service === 'dogWalking' ? 1 : days;
  // The Pet Sitters of this place for these criteria; `start` undefined = whatever the dates.
  // React Compiler memoizes these computations.
  const findSitters = (start: string | undefined) => {
    if (!origin || chosen.length === 0) return [];
    const results = rankSitters(allSitters(mySitter, remoteSitters), {
      service,
      species: [...new Set(chosen.map((p) => p.species))],
      sizes: petSizes(chosen),
      // Dog walking: one day, `days` walks on it (agenda Pro: walk capacity).
      dates: start ? datesCovered(start, span) : [],
      walks: service === 'dogWalking' ? days : undefined,
      origin,
    }).filter((r) => getCity(r.sitter.cityId).country === country);
    const inArea = area ? results.filter((r) => r.distanceKm <= area.radiusKm) : results;
    return applyMapFilters(inArea, filters, { service, size, favorites });
  };
  const filtered = findSitters(startDate);
  // Nobody free on these dates: how many are here all the same, and the first dates when one of them is free.
  const busyHere = filtered.length ? 0 : findSitters(undefined).length;
  const freeFrom = busyHere ? firstStartWith(startDate, toIsoDay(new Date()), 120, (d) => findSitters(d).length > 0) : undefined;
  const place = area ? 'dans cette zone' : `près de ${owner?.location?.town ?? city?.name ?? ''}`;
  // « En avant »: at most two Pro Pet Sitters at the top of the list, a different order every day.
  const { list: shown, featured } = featureProSitters(filtered, toIsoDay(new Date()));
  useSittersOnOpen();
  // From the site's form (« Voir les Pet Sitters », through /pet-sitters for a signed-in Owner): the service and the
  // place of the link (a position rounded to about 1 km and its name, or a postal code alone) and its dates become this search's,
  // once; the position stays the Owner's search position.
  const link = useLocalSearchParams<{ cp?: string; near?: string; place?: string; service?: string; start?: string; end?: string }>();
  useEffect(() => {
    const linkService = serviceParam(link.service);
    const linkNear = nearParam(link.near);
    const linkCp = linkNear ? '' : postalParam(link.cp);
    const linkDays = datesParam(link.start, link.end, toIsoDay(new Date()));
    if (!linkService && !linkNear && !linkCp && !linkDays) return;
    if (linkService) set({ service: linkService });
    // The dates of the site's search: the first day, and the length of the stay (a walk keeps its number of walks).
    if (linkDays) set((linkService ?? useSearchStore.getState().service) === 'dogWalking' ? { startDate: linkDays.startDate } : linkDays);
    router.setParams({ cp: undefined, near: undefined, place: undefined, service: undefined, start: undefined, end: undefined });
    const adopt = (location: OwnerLocation, cityId: string) => {
      useAppStore.getState().setOwnerLocation(location, cityId);
      setArea(undefined);
      setVisible(undefined);
      setMapEpoch((n) => n + 1);
    };
    if (linkNear) {
      const place = placeParam(link.place);
      adopt({ ...linkNear, source: 'address', label: place || 'Ma position', town: place || undefined }, nearestCity(linkNear, CITIES).id);
      return;
    }
    if (!linkCp) return;
    locateAddress('', linkCp).then((r) => {
      if (r.ok) adopt(r.location, r.cityId);
    });
  }, [link.cp, link.near, link.place, link.service, link.start, link.end, set]);
  // UX law 9: the photos of the Pet Sitters on the map are in the cache before their card or profile opens.
  const photoKey = shown.map((r) => r.sitter.photoUri ?? '').join('|');
  useEffect(() => prefetchImages(photoKey.split('|')), [photoKey]);
  // Pet Sitter statistics: who appeared in this search (counted once a day by the server).
  const shownKey = shown.map((r) => r.sitter.id).join('|');
  useEffect(() => noteSitterViews('impression', shownKey.split('|')), [shownKey]);
  const filterCount = activeFilterCount(filters);
  const offerArea = !!visible && !!origin && areaChanged(area ?? { center: origin, radiusKm: visible.radiusKm }, visible);
  const currencySign = currencyFor(country) === 'EUR' ? '€' : 'CHF';

  if (pets.length === 0) {
    return (
      <Screen hero={{ title: 'Rechercher' }}>
        <EmptyState
          icon="paw"
          title="Commencez par votre animal"
          body="Le profil de votre animal permet de trouver des Pet Sitters compatibles et de calculer le bon tarif.">
          <Button label="Créer son profil" onPress={() => router.push('/pet/new')} />
        </EmptyState>
      </Screen>
    );
  }

  const togglePet = (id: string) => {
    const next = effectiveIds.includes(id) ? effectiveIds.filter((x) => x !== id) : [...effectiveIds, id];
    if (next.length) set({ petIds: next });
  };
  // The tapped card grows into the profile (UX law 2).
  const openProfile = (id: string, e?: GestureResponderEvent) => {
    useSearchStore.setState({ petIds: effectiveIds });
    void openFromPress(e, () => router.push({ pathname: '/sitter/[id]', params: { id } }));
  };

  const busyText = `${busyHere} Pet Sitter${busyHere > 1 ? 's' : ''} ${place}, mais pas libre${busyHere > 1 ? 's' : ''} à ces dates (${formatRange(startDate, span)}).`;
  const freeAction = freeFrom ? (
    <Button
      label={`Voir les dates libres : ${formatRange(freeFrom, span)}`}
      size="sm"
      variant="secondary"
      icon="calendar"
      onPress={() => {
        set({ startDate: freeFrom });
        setSelectedId(undefined);
      }}
      testID="search-free-dates"
    />
  ) : null;

  const serviceChips = (
    <View style={styles.serviceRow}>
      {SERVICE_TABS.map((t) => (
        <Chip
          key={t.value}
          label={t.label}
          icon={t.icon}
          selected={service === t.value}
          onPress={() => {
            set({ service: t.value });
            setSelectedId(undefined);
          }}
          testID={`search-service-${t.value}`}
        />
      ))}
    </View>
  );

  const criteria = (
    <>
      <View style={styles.block}>
        <Text variant="label" color="textMuted">
          Pour
        </Text>
        <View style={styles.chips}>
          {eligiblePets.map((p) => (
            <Chip
              key={p.id}
              label={p.name}
              icon={speciesIcon(p.species)}
              selected={effectiveIds.includes(p.id)}
              onPress={() => togglePet(p.id)}
              testID={`search-pet-${p.name}`}
            />
          ))}
        </View>
        {eligiblePets.length === 0 ? (
          <Text variant="caption" color="textMuted">
            La promenade concerne uniquement les chiens.
          </Text>
        ) : null}
      </View>
      <DateField
        startDate={startDate}
        days={days}
        single={service === 'dogWalking'}
        onChange={(d, n) => set(service === 'dogWalking' ? { startDate: d } : { startDate: d, days: n })}
        testID="search-date-field"
      />
      {service === 'dogWalking' ? (
        <Stepper label="Nombre de promenades" value={days} onChange={(v) => set({ days: v })} min={1} max={30} />
      ) : null}
    </>
  );

  const moreCount = [filters.maxAvgCents, filters.verifiedOnly, filters.garden, filters.noResidentPets, filters.favoritesOnly].filter(Boolean).length;
  const showMore = moreFilters || moreCount > 0;

  const sheets = (
    <>
      <LocationSheet
        visible={locationOpen}
        onClose={() => {
          setLocationOpen(false);
          // A new position starts a new search around it.
          setArea(undefined);
          setVisible(undefined);
          setMapEpoch((n) => n + 1);
        }}
      />
      <Sheet visible={filtersOpen} onClose={() => setFiltersOpen(false)} title="Filtres">
        {criteria}
        <View style={styles.block}>
          <Text variant="label" color="textMuted">
            Distance maximale
          </Text>
          <View style={styles.chips}>
            {DISTANCE_CHOICES.map((km) => (
              <Chip
                key={km}
                label={`${km} km`}
                selected={filters.maxKm === km}
                onPress={() => setFilters({ maxKm: filters.maxKm === km ? undefined : km })}
                testID={`filter-km-${km}`}
              />
            ))}
          </View>
        </View>
        <View style={styles.block}>
          <Text variant="label" color="textMuted">
            Note minimale
          </Text>
          <View style={styles.chips}>
            {RATING_CHOICES.map((r) => (
              <Chip
                key={r}
                label={`${String(r).replace('.', ',')} et +`}
                icon="star-fill"
                selected={filters.minRating === r}
                onPress={() => setFilters({ minRating: filters.minRating === r ? undefined : r })}
                testID={`filter-rating-${r}`}
              />
            ))}
          </View>
        </View>
        {/* UX law 8 (Hick): the two filters used most stay in view, the rest behind « Plus de filtres ». */}
        <Tappable
          onPress={() => setMoreFilters((v) => !v)}
          style={styles.moreToggle}
          accessibilityRole="button"
          accessibilityState={{ expanded: showMore }}
          testID="filters-more">
          <Text variant="label" color="primary">
            {showMore ? 'Moins de filtres' : 'Plus de filtres'}
          </Text>
          {moreCount && !showMore ? (
            <Text variant="label" color="primary" raw>
              · {moreCount}
            </Text>
          ) : null}
          <Icon name={showMore ? 'chevron-up' : 'chevron-down'} size={16} color="primary" />
        </Tappable>
        {showMore ? (
          <>
            <View style={styles.block}>
              <Text variant="label" color="textMuted">
                Prix moyen maximal
              </Text>
              <View style={styles.chips}>
                {PRICE_CHOICES.map((p) => (
                  <Chip
                    key={p}
                    label={`≤ ${p} ${currencySign}`}
                    selected={filters.maxAvgCents === p * 100}
                    onPress={() => setFilters({ maxAvgCents: filters.maxAvgCents === p * 100 ? undefined : p * 100 })}
                    testID={`filter-price-${p}`}
                  />
                ))}
              </View>
            </View>
            <View style={styles.block}>
              <Text variant="label" color="textMuted">
                Pet Sitter
              </Text>
              <View style={styles.chips}>
                <Chip
                  label="Identité vérifiée"
                  icon="check"
                  selected={!!filters.verifiedOnly}
                  onPress={() => setFilters({ verifiedOnly: !filters.verifiedOnly })}
                  testID="filter-verified"
                />
                {service === 'boarding' ? (
                  <>
                    <Chip
                      label="Avec jardin"
                      icon="tree"
                      selected={!!filters.garden}
                      onPress={() => setFilters({ garden: !filters.garden })}
                      testID="filter-garden"
                    />
                    <Chip
                      label="Sans animaux au foyer"
                      selected={!!filters.noResidentPets}
                      onPress={() => setFilters({ noResidentPets: !filters.noResidentPets })}
                      testID="filter-nopets"
                    />
                  </>
                ) : null}
                <Chip
                  label="Mes favoris"
                  icon="heart"
                  selected={!!filters.favoritesOnly}
                  onPress={() => setFilters({ favoritesOnly: !filters.favoritesOnly })}
                  testID="filter-favorites"
                />
              </View>
            </View>
          </>
        ) : null}
        {filterCount ? (
          <Button
            label="Réinitialiser les filtres"
            variant="ghost"
            onPress={() => useSearchStore.setState({ filters: {} })}
            testID="filters-reset"
          />
        ) : null}
        <Button
          label={`Voir ${shown.length} Pet Sitter${shown.length > 1 ? 's' : ''}`}
          onPress={() => setFiltersOpen(false)}
          testID="filters-apply"
        />
      </Sheet>
    </>
  );

  if (view === 'list') {
    return (
      <Screen
        hero={{
          title: 'Rechercher',
          right: (
            <Tappable accessibilityRole="button" onPress={() => setView('map')} style={styles.viewToggle} testID="search-view-map">
              <Icon name="map" size={18} />
              <Text variant="label">Carte</Text>
            </Tappable>
          ),
        }}
        footer={
          selectedSitterIds.length ? (
            <Button
              testID="send-request"
              label={`Envoyer ma demande à ${selectedSitterIds.length} Pet Sitter${selectedSitterIds.length > 1 ? 's' : ''}`}
              onPress={() => {
                useSearchStore.setState({ petIds: effectiveIds });
                router.push('/request/new');
              }}
            />
          ) : undefined
        }>
        {serviceChips}
        <Text variant="caption" color="textMuted">
          {SERVICE_HINT[service]}
        </Text>
        {criteria}
        <Text variant="title" style={styles.resultsTitle}>
          {shown.length} Pet Sitter{shown.length > 1 ? 's' : ''} disponible{shown.length > 1 ? 's' : ''} {place}
        </Text>
        {shown.length > 0 ? (
          <Text variant="caption" color="textMuted">
            Sélectionnez un ou plusieurs profils pour envoyer une seule demande.
          </Text>
        ) : (
          <EmptyState
            icon="calendar"
            title={busyHere ? 'Pas libre à ces dates' : 'Personne pour ces critères'}
            body={busyHere ? busyText : 'Essayez d’autres dates, un autre service ou une durée plus courte.'}>
            {freeAction}
          </EmptyState>
        )}
        {shown.map((r) => (
          <SitterCard
            key={r.sitter.id}
            sitter={r.sitter}
            distanceKm={r.distanceKm}
            boosted={r.boosted}
            featured={featured.has(r.sitter.id)}
            selected={selectedSitterIds.includes(r.sitter.id)}
            onToggle={() => toggleSitter(r.sitter.id)}
            onPress={(e) => openProfile(r.sitter.id, e)}
          />
        ))}
        {sheets}
      </Screen>
    );
  }

  const located = !!owner?.location;
  const selected = shown.find((r) => r.sitter.id === selectedId);

  return (
    <View style={styles.mapRoot} onTouchStart={blockTabSwipe /* the map pans with the finger */}>
      {origin ? (
        <SitterMap
          key={home ? `${home.lat},${home.lng},${mapEpoch}` : 'none'}
          me={owner?.location}
          center={origin}
          centerLabel={city?.name ?? ''}
          pins={shown.map((r) => ({
            id: r.sitter.id,
            location: r.sitter.location,
            label: `${r.sitter.firstName}, ${formatDistance(r.distanceKm)}`,
          }))}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onRegionChange={setVisible}
        />
      ) : null}

      {!located ? (
        <>
          <BlurView intensity={40} tint="light" style={StyleSheet.absoluteFill} />
          <View style={styles.gate} testID="map-gate">
            <ConcentricView style={styles.gateCard}>
              <View style={styles.gateIcon}>
                <Icon name="map-pin" size={24} color="primary" />
              </View>
              <Text variant="title" align="center">
                Où cherchez-vous ?
              </Text>
              <Text variant="callout" color="textMuted" align="center">
                Autorisez la géolocalisation ou ajoutez votre adresse pour voir les Pet Sitters autour de vous.
              </Text>
              {gpsError ? (
                <Text variant="caption" color="danger" align="center" testID="map-gate-error">
                  {gpsError}
                </Text>
              ) : null}
              <Button
                label="Autoriser la géolocalisation"
                icon="navigation"
                loading={gpsBusy}
                onPress={async () => {
                  setGpsBusy(true);
                  setGpsError(undefined);
                  const r = await locateWithGps();
                  setGpsBusy(false);
                  if (r.ok) {
                    useAppStore.getState().setOwnerLocation(r.location, r.cityId);
                    setArea(undefined);
                  } else setGpsError(r.error);
                }}
                testID="map-allow-location"
              />
              <Button label="Ajouter mon adresse" variant="secondary" onPress={() => setLocationOpen(true)} testID="map-add-address" />
            </ConcentricView>
          </View>
        </>
      ) : null}

      {split && located ? (
        <ConcentricView style={styles.panel} testID="search-panel">
          <Text variant="title" style={styles.panelTitle}>
            {shown.length} Pet Sitter{shown.length > 1 ? 's' : ''} disponible{shown.length > 1 ? 's' : ''} {place}
          </Text>
          <ElasticScrollView contentContainerStyle={styles.panelList} showsVerticalScrollIndicator={false}>
            {shown.length === 0 ? (
              <View style={styles.emptyBlock} testID="search-empty">
                <Text variant="callout" color="textMuted">
                  {busyHere ? busyText : 'Essayez d’autres dates, un autre service ou une durée plus courte.'}
                </Text>
                {freeAction}
              </View>
            ) : (
              <Text variant="caption" color="textMuted">
                Sélectionnez un ou plusieurs profils pour envoyer une seule demande.
              </Text>
            )}
            {shown.map((r) => (
              <SitterCard
                key={r.sitter.id}
                sitter={r.sitter}
                distanceKm={r.distanceKm}
                boosted={r.boosted}
                featured={featured.has(r.sitter.id)}
                selected={selectedSitterIds.includes(r.sitter.id)}
                onToggle={() => toggleSitter(r.sitter.id)}
                onPress={() => setSelectedId(r.sitter.id)}
              />
            ))}
          </ElasticScrollView>
          {selectedSitterIds.length ? (
            <Button
              testID="send-request-panel"
              label={`Envoyer ma demande à ${selectedSitterIds.length} Pet Sitter${selectedSitterIds.length > 1 ? 's' : ''}`}
              onPress={() => {
                useSearchStore.setState({ petIds: effectiveIds });
                router.push('/request/new');
              }}
            />
          ) : null}
        </ConcentricView>
      ) : null}

      <View style={[styles.top, { paddingTop: insets.top + spacing.sm }, split && located ? styles.besidePanel : null]} pointerEvents="box-none">
        <View style={styles.topRow}>
          <Tappable
            accessibilityRole="button"
            accessibilityLabel="Changer de lieu de recherche"
            onPress={() => setLocationOpen(true)}
            style={styles.searchPill}
            testID="search-location">
            <Icon name="search" size={18} color="textSubtle" />
            <Text variant="body" color={located ? 'text' : 'textSubtle'} numberOfLines={1} style={styles.flex}>
              {owner?.location?.label ?? 'Où chercher ?'}
            </Text>
            <Icon name="navigation" size={16} color="textSubtle" />
          </Tappable>
          <Tappable
            accessibilityRole="button"
            accessibilityLabel={filterCount ? `Filtres, ${filterCount} actif${filterCount > 1 ? 's' : ''}` : 'Filtres'}
            onPress={() => setFiltersOpen(true)}
            style={styles.roundButton}
            testID="search-filters">
            <Icon name="sliders" size={20} />
            {filterCount ? (
              <View style={styles.badge}>
                <Text variant="badge" color="textInverse">
                  {filterCount}
                </Text>
              </View>
            ) : null}
          </Tappable>
          <Tappable
            accessibilityRole="button"
            accessibilityLabel="Afficher la liste"
            onPress={() => setView('list')}
            style={styles.roundButton}
            testID="search-view-list">
            <Icon name="list" size={20} />
          </Tappable>
        </View>
        {serviceChips}
        {located && offerArea ? (
          <Tappable
            accessibilityRole="button"
            onPress={() => {
              setArea(visible);
              setSelectedId(undefined);
            }}
            style={styles.areaButton}
            testID="search-this-area">
            <Icon name="refresh-cw" size={16} />
            <Text variant="label">Rechercher dans cette zone</Text>
          </Tappable>
        ) : null}
        {located && shown.length === 0 ? (
          <View style={styles.emptyPill} testID="map-empty">
            <Text variant="caption">{busyHere ? busyText : 'Aucun Pet Sitter ici avec ces critères.'}</Text>
            {split ? null : freeAction}
          </View>
        ) : null}
      </View>

      {selected && located ? (
        <View style={[styles.bottom, { bottom: tabSpace }, split ? styles.bottomSplit : null]} pointerEvents="box-none">
          <SitterMapCard
            sitter={selected.sitter}
            distanceKm={owner?.location ? distanceKm(owner.location, selected.sitter.location) : selected.distanceKm}
            service={service}
            averageCents={size ? averageRecentPrice(selected.sitter, service, size) : undefined}
            currency={currencyFor(country)}
            favorite={favorites.includes(selected.sitter.id)}
            onToggleFavorite={() => toggleFavorite(selected.sitter.id)}
            onOpen={(e) => openProfile(selected.sitter.id, e)}
            onRequest={() => {
              // This sitter alone, with the search's pets and dates (still editable in the request).
              useSearchStore.setState({ petIds: effectiveIds, selectedSitterIds: [selected.sitter.id] });
              router.push('/request/new');
            }}
          />
        </View>
      ) : null}
      {sheets}
    </View>
  );
}

/** Width of the results panel beside the map (web app on a computer). */
const PANEL_WIDTH = 400;

const styles = themedStyles(() => ({
  flex: { flex: 1 },
  block: { gap: spacing.sm },
  moreToggle: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, alignSelf: 'flex-start', minHeight: 44 },
  serviceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  resultsTitle: { marginTop: spacing.md },
  viewToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
  },
  mapRoot: { flex: 1, backgroundColor: colors.mapLand },
  top: { position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: layout.screenPadding, gap: spacing.md },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  searchPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    ...shadow.floating,
    shadowOpacity: 0.08,
  },
  roundButton: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.floating,
    shadowOpacity: 0.08,
  },
  emptyBlock: { gap: spacing.sm },
  gate: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'center', paddingHorizontal: layout.screenPadding },
  gateCard: { backgroundColor: colors.surface, borderRadius: radius.xl, padding: spacing.xl, gap: spacing.md, ...shadow.floating },
  gateIcon: {
    alignSelf: 'center',
    width: 52,
    height: 52,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.mapAction,
    alignItems: 'center',
    justifyContent: 'center',
  },
  areaButton: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    ...shadow.floating,
    shadowOpacity: 0.12,
  },
  emptyPill: {
    alignSelf: 'center',
    alignItems: 'center',
    gap: spacing.xs,
    maxWidth: 420,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  bottom: { position: 'absolute', left: layout.screenPadding, right: layout.screenPadding, bottom: spacing.lg },
  // Computer: results panel on the left of the map, controls and the selected card to its right.
  panel: {
    position: 'absolute',
    left: spacing.lg,
    top: spacing.lg,
    bottom: spacing.lg,
    width: PANEL_WIDTH,
    zIndex: 2,
    padding: spacing.lg,
    gap: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: colors.background,
    ...shadow.floating,
  },
  panelTitle: { marginBottom: -spacing.xs },
  panelList: { gap: spacing.md, paddingBottom: spacing.sm },
  besidePanel: { left: PANEL_WIDTH + spacing.lg, paddingTop: spacing.lg },
  bottomSplit: { left: PANEL_WIDTH + spacing.lg * 2, right: undefined, width: 420 },
}));

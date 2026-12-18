import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button, Icon, Input, RevealTarget, Tappable, Text, useReveal } from '@/components/ui';
import type { Country } from '@/domain/types';
import { CLOSED_PLACE_MESSAGE, countryName, isOpenCountry, isOpenPlace } from '@/features/locale/countries';
import { MIN_QUERY, type AddressSuggestion } from '@/features/location/addressSearch';
import { postalExample, postalHasLetters } from '@/features/location/postalCode';
import { getCity } from '@/features/sitters/cities';
import { tr, useLanguage } from '@/i18n';
import { searchAddresses } from '@/lib/addressSearch';
import { deviceCountry } from '@/lib/deviceRegion';
import { locateAddress, locateWithGps, placeFromSuggestion, type LocationResult } from '@/lib/ownerLocation';
import { colors, radius, spacing, themedStyles } from '@/theme';

import { CountryField } from './CountryField';

export type PickedPlace = Extract<LocationResult, { ok: true }>;

/**
 * Sign-up location (founder's request, 01/12/2026): instead of a list of cities, the member allows the
 * location ("when in use") or types the address. While typing, the official directories of France and
 * Switzerland suggest full addresses (founder's request, 02/12/2026: "5 Avenue Anatole France" offers
 * "5 Avenue Anatole France, 75007 Paris"); the chosen one sets the exact position, the country and the currency.
 * Without a suggestion (offline), the postal code still works. The nearest served city in that country sets
 * the minimum prices. Europe (04/12/2026): the other served countries are suggested by OpenStreetMap (Photon), and a
 * postal code alone is read in the country chosen above it (starting on the device's country).
 */
export function AddressPicker({ value, onChange }: { value?: PickedPlace; onChange: (place: PickedPlace | undefined) => void }) {
  const [street, setStreet] = useState('');
  const [country, setCountry] = useState<Country>(() => value?.address?.country ?? deviceCountry());
  const [postal, setPostal] = useState('');
  const [busy, setBusy] = useState<'gps' | 'address'>();
  const [gpsError, setGpsError] = useState<string>();
  const [postalError, setPostalError] = useState<string>();
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([]);
  // France first (05/12/2026): an address in a country that is not open yet is not taken.
  const [closed, setClosed] = useState(false);
  const [searching, setSearching] = useState(false);
  // No directory answered: the member is told, and the postal code below still works.
  const [unavailable, setUnavailable] = useState(false);
  // Text set by "Utiliser ma position" or a chosen suggestion is not searched again.
  const quiet = useRef(false);
  const reveal = useReveal();
  const lang = useLanguage();

  // The list opens below the field: it scrolls into view (otherwise hidden under the keyboard or the button).
  useEffect(() => {
    if (!suggestions.length) return;
    const t = setTimeout(() => reveal('address-suggestions', { focus: false }), 50);
    return () => clearTimeout(t);
  }, [suggestions, reveal]);

  useEffect(() => {
    if (quiet.current) {
      quiet.current = false;
      return;
    }
    const q = street.trim();
    if (q.length < MIN_QUERY) {
      const t = setTimeout(() => {
        setSuggestions([]);
        setUnavailable(false);
      }, 0);
      return () => clearTimeout(t);
    }
    const ctrl = new AbortController();
    // A short pause after the last key, so that each keystroke does not send a search.
    const t = setTimeout(() => {
      setSearching(true);
      searchAddresses(q, country, ctrl.signal)
        .then(({ list, unavailable: down }) => {
          if (ctrl.signal.aborted) return;
          setSuggestions(list.filter((sug) => isOpenPlace(sug.country, sug.point)));
          setUnavailable(down);
        })
        .finally(() => !ctrl.signal.aborted && setSearching(false));
    }, 300);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [street, country]);

  /** Passes the place on, only in the launch zone (Geneva area, 05/12/2026). */
  const accept = (place: PickedPlace) => {
    const c = place.address?.country ?? getCity(place.cityId).country;
    if (!isOpenPlace(c, place.location)) {
      setClosed(true);
      onChange(undefined);
      return;
    }
    setClosed(false);
    onChange(place);
  };

  const choose = (sug: AddressSuggestion) => {
    quiet.current = true;
    setStreet(sug.street ?? sug.label);
    if (sug.postalCode) setPostal(sug.postalCode);
    setCountry(sug.country);
    setSuggestions([]);
    setPostalError(undefined);
    accept(placeFromSuggestion(sug));
  };

  if (value) {
    const city = getCity(value.cityId);
    // The country of the address itself (Viry → France, paid in euros), not of the nearest served city.
    const placeCountry = value.address?.country ?? city.country;
    return (
      <View style={styles.chosen} testID="address-chosen">
        <View style={styles.pin}>
          <Icon name={value.location.source === 'gps' ? 'navigation' : 'map-pin'} size={18} color="primary" />
        </View>
        <View style={styles.flex}>
          <Text variant="bodyStrong" raw={value.location.label !== 'Ma position'}>
            {value.location.label}
          </Text>
          <Text variant="caption" color="textMuted" testID="address-country">
            {placeCountry === 'CH' ? 'Suisse ou Liechtenstein · paiements en CHF' : `${tr(countryName(placeCountry), lang)} · paiements en €`}
          </Text>
        </View>
        <Tappable accessibilityRole="button" onPress={() => onChange(undefined)} testID="address-change">
          <Text variant="callout" color="primary">
            Modifier
          </Text>
        </Tappable>
      </View>
    );
  }

  const useGps = async () => {
    setBusy('gps');
    setGpsError(undefined);
    const r = await locateWithGps();
    setBusy(undefined);
    if (r.ok) {
      // The address found from the position fills the form (shown again with "Modifier").
      quiet.current = true;
      if (r.address?.street) setStreet(r.address.street);
      if (r.address?.postalCode) setPostal(r.address.postalCode);
      if (r.address?.country && isOpenCountry(r.address.country)) setCountry(r.address.country);
      accept(r);
    } else setGpsError(r.error);
  };
  const saveAddress = async () => {
    setBusy('address');
    setPostalError(undefined);
    // France and Switzerland are told apart by the code itself (5 or 4 digits), as before Europe.
    const r = await locateAddress(street, postal, country === 'FR' || country === 'CH' ? undefined : country);
    setBusy(undefined);
    if (r.ok) accept(r);
    else setPostalError(r.error);
  };

  return (
    <View style={styles.wrap}>
      {closed ? (
        <Text variant="callout" color="danger" testID="address-closed-country">
          {CLOSED_PLACE_MESSAGE}
        </Text>
      ) : null}
      <Button label="Utiliser ma position" icon="navigation" variant="secondary" loading={busy === 'gps'} onPress={useGps} testID="address-gps" />
      {gpsError ? (
        <Text variant="caption" color="danger">
          {gpsError}
        </Text>
      ) : null}
      <Text variant="caption" color="textMuted" align="center">
        ou indiquez votre adresse
      </Text>
      <Input
        label="Adresse"
        value={street}
        onChangeText={setStreet}
        placeholder="Ex. 5 avenue Anatole France, Paris"
        autoComplete="street-address"
        autoCorrect={false}
        trailing={searching ? <ActivityIndicator size="small" color={colors.textMuted} /> : undefined}
        helper={
          suggestions.length
            ? undefined
            : unavailable
              ? 'Suggestions indisponibles pour le moment : indiquez votre code postal ci-dessous.'
              : 'Commencez à écrire : 4PetsGo vous propose l’adresse complète.'
        }
        testID="address-street"
      />
      {suggestions.length ? (
        <RevealTarget id="address-suggestions">
          <View style={styles.list} accessibilityRole="list" testID="address-suggestions">
            {suggestions.map((sug, i) => (
              <Tappable
                key={sug.id}
                accessibilityRole="button"
                onPress={() => choose(sug)}
                style={[styles.suggestion, i > 0 ? styles.divider : null]}
                testID={`address-suggestion-${i}`}>
                <Icon name="map-pin" size={16} color="textMuted" />
                <View style={styles.flex}>
                  <Text variant="body" raw numberOfLines={1}>
                    {sug.street ?? sug.label}
                  </Text>
                  <Text variant="caption" color="textMuted" raw numberOfLines={1}>
                    {[sug.postalCode, sug.city].filter(Boolean).join(' ')} · {tr(countryName(sug.country), lang)}
                  </Text>
                </View>
              </Tappable>
            ))}
          </View>
        </RevealTarget>
      ) : null}
      <Text variant="caption" color="textMuted">
        Ou seulement votre code postal :
      </Text>
      <CountryField
        value={country}
        onChange={(c) => {
          setCountry(c);
          setPostalError(undefined);
        }}
        testID="address-country-field"
      />
      <Input
        label="Code postal"
        required
        value={postal}
        onChangeText={(t) => {
          setPostal(t);
          setPostalError(undefined);
        }}
        placeholder={(country === 'FR' || country === 'CH') && isOpenCountry('CH') ? 'Ex. 75011 ou 1204' : `Ex. ${postalExample(country)}`}
        keyboardType={postalHasLetters(country) ? 'default' : /-/.test(postalExample(country)) ? 'numbers-and-punctuation' : 'number-pad'}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={10}
        error={postalError}
        testID="address-postal"
      />
      <Button
        label="Valider l’adresse"
        variant="secondary"
        disabled={postal.replace(/\s/g, '').length < 4}
        loading={busy === 'address'}
        onPress={saveAddress}
        testID="address-save"
      />
    </View>
  );
}

const styles = themedStyles(() => ({
  wrap: { gap: spacing.sm },
  flex: { flex: 1 },
  chosen: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.brandSurface,
  },
  list: {
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.fieldBorder,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 48,
  },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  pin: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));

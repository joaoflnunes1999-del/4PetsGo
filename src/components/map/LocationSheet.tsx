import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CountryField } from '@/components/onboarding/CountryField';
import { Button, Input, Sheet, Text } from '@/components/ui';
import type { Country } from '@/domain/types';
import { postalExample, postalHasLetters } from '@/features/location/postalCode';
import { CLOSED_PLACE_MESSAGE, isOpenCountry, isOpenPlace } from '@/features/locale/countries';
import { getCity } from '@/features/sitters/cities';
import { deviceCountry } from '@/lib/deviceRegion';
import { locateAddress, locateWithGps } from '@/lib/ownerLocation';
import { useAppStore } from '@/store/useAppStore';
import { spacing } from '@/theme';

/** Geneva area first (05/12/2026): a position or an address outside the launch zone is not taken. */
const CLOSED = CLOSED_PLACE_MESSAGE;

/** Where to search from: the device position, or an address found by its postal code in the chosen country. */
export function LocationSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [street, setStreet] = useState('');
  const [postal, setPostal] = useState('');
  const cityId = useAppStore((st) => st.owner?.cityId);
  const [country, setCountry] = useState<Country>(() => (cityId ? getCity(cityId).country : deviceCountry()));
  const [busy, setBusy] = useState<'gps' | 'address'>();
  const [error, setError] = useState<string>();
  const [postalError, setPostalError] = useState<string>();

  const useGps = async () => {
    setBusy('gps');
    setError(undefined);
    const r = await locateWithGps();
    setBusy(undefined);
    if (!r.ok) return setError(r.error);
    if (!isOpenPlace(r.address?.country ?? getCity(r.cityId).country, r.location)) return setError(CLOSED);
    useAppStore.getState().setOwnerLocation(r.location, r.cityId);
    onClose();
  };
  const saveAddress = async () => {
    setBusy('address');
    setPostalError(undefined);
    const r = await locateAddress(street, postal, country === 'FR' || country === 'CH' ? undefined : country);
    setBusy(undefined);
    if (!r.ok) return setPostalError(r.error);
    if (!isOpenPlace(r.address?.country ?? getCity(r.cityId).country, r.location)) return setPostalError(CLOSED);
    useAppStore.getState().setOwnerLocation(r.location, r.cityId);
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Où chercher ?">
      <Button label="Utiliser ma position" icon="navigation" variant="secondary" loading={busy === 'gps'} onPress={useGps} testID="location-gps" />
      {error ? (
        <Text variant="caption" color="danger" testID="location-error">
          {error}
        </Text>
      ) : null}
      <View style={styles.or}>
        <Text variant="caption" color="textMuted" align="center">
          ou indiquez votre adresse
        </Text>
      </View>
      <Input label="Adresse (facultative)" value={street} onChangeText={setStreet} placeholder="Ex. 12 rue des Lilas" testID="location-street" />
      <CountryField
        value={country}
        onChange={(c) => {
          setCountry(c);
          setPostalError(undefined);
        }}
        testID="location-country"
      />
      <Input
        label="Code postal"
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
        testID="location-postal"
      />
      <Text variant="caption" color="textMuted">
        La recherche se fait autour de votre code postal. Votre adresse n’est jamais affichée publiquement.
      </Text>
      <Button label="Rechercher ici" disabled={postal.replace(/\s/g, '').length < 4} loading={busy === 'address'} onPress={saveAddress} testID="location-save" />
    </Sheet>
  );
}

const styles = StyleSheet.create({ or: { paddingVertical: spacing.xs } });

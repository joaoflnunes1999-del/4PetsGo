import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Icon, Input, Tappable, Text } from '@/components/ui';
import { getCity } from '@/features/sitters/cities';
import { locateAddress, locateWithGps, type LocationResult } from '@/lib/ownerLocation';
import { colors, radius, spacing } from '@/theme';

export type PickedPlace = Extract<LocationResult, { ok: true }>;

/**
 * Sign-up location (founder's request, 01/12/2026): instead of a list of cities, the member allows the
 * location ("when in use") or types the address (street optional, postal code required). The nearest
 * served city then sets the country, the currency and the minimum prices.
 */
export function AddressPicker({ value, onChange }: { value?: PickedPlace; onChange: (place: PickedPlace | undefined) => void }) {
  const [street, setStreet] = useState('');
  const [postal, setPostal] = useState('');
  const [busy, setBusy] = useState<'gps' | 'address'>();
  const [gpsError, setGpsError] = useState<string>();
  const [postalError, setPostalError] = useState<string>();

  if (value) {
    const city = getCity(value.cityId);
    return (
      <View style={styles.chosen} testID="address-chosen">
        <View style={styles.pin}>
          <Icon name={value.location.source === 'gps' ? 'navigation' : 'map-pin'} size={18} color="primary" />
        </View>
        <View style={styles.flex}>
          <Text variant="bodyStrong" raw={value.location.label !== 'Ma position'}>
            {value.location.label}
          </Text>
          <Text variant="caption" color="textMuted">
            {city.name} · {city.country === 'CH' ? 'Suisse' : 'France'}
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
      if (r.address?.street) setStreet(r.address.street);
      if (r.address?.postalCode) setPostal(r.address.postalCode);
      onChange(r);
    } else setGpsError(r.error);
  };
  const saveAddress = async () => {
    setBusy('address');
    setPostalError(undefined);
    const r = await locateAddress(street, postal);
    setBusy(undefined);
    if (r.ok) onChange(r);
    else setPostalError(r.error);
  };

  return (
    <View style={styles.wrap}>
      <Button label="Utiliser ma position" icon="navigation" variant="secondary" loading={busy === 'gps'} onPress={useGps} testID="address-gps" />
      {gpsError ? (
        <Text variant="caption" color="danger">
          {gpsError}
        </Text>
      ) : null}
      <Text variant="caption" color="textMuted" align="center">
        ou indiquez votre adresse
      </Text>
      <Input label="Adresse (facultative)" value={street} onChangeText={setStreet} placeholder="Ex. 12 rue des Lilas" autoComplete="street-address" testID="address-street" />
      <Input
        label="Code postal *"
        value={postal}
        onChangeText={(t) => {
          setPostal(t);
          setPostalError(undefined);
        }}
        placeholder="Ex. 75011 ou 1204"
        keyboardType="number-pad"
        maxLength={6}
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

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  flex: { flex: 1 },
  chosen: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.brandSurface },
  pin: { width: 36, height: 36, borderRadius: radius.pill, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
});

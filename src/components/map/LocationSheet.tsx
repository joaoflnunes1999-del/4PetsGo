import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CityPicker } from '@/components/CityPicker';
import { Button, Input, Sheet, Text } from '@/components/ui';
import { getCity } from '@/features/sitters/cities';
import { locateAddress, locateWithGps } from '@/lib/ownerLocation';
import { useAppStore } from '@/store/useAppStore';
import { spacing } from '@/theme';

/** Where to search from: the device position, or a typed address (street + city). */
export function LocationSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const owner = useAppStore((s) => s.owner);
  const [street, setStreet] = useState('');
  const [cityId, setCityId] = useState(owner?.cityId);
  const [busy, setBusy] = useState<'gps' | 'address'>();
  const [error, setError] = useState<string>();

  const useGps = async () => {
    setBusy('gps');
    setError(undefined);
    const r = await locateWithGps();
    setBusy(undefined);
    if (!r.ok) return setError(r.error);
    useAppStore.getState().setOwnerLocation(r.location, r.cityId);
    onClose();
  };
  const saveAddress = async () => {
    if (!cityId) return;
    setBusy('address');
    const loc = await locateAddress(street, getCity(cityId));
    setBusy(undefined);
    useAppStore.getState().setOwnerLocation(loc, cityId);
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
      <Input label="Adresse (rue et numéro)" value={street} onChangeText={setStreet} placeholder="Ex. 12 rue des Lilas" testID="location-street" />
      <CityPicker value={cityId} onChange={setCityId} />
      <Text variant="caption" color="textMuted">
        Votre adresse sert uniquement à trouver les Pet Sitters proches. Elle n’est jamais affichée publiquement.
      </Text>
      <Button label="Enregistrer l’adresse" disabled={!cityId} loading={busy === 'address'} onPress={saveAddress} testID="location-save" />
    </Sheet>
  );
}

const styles = StyleSheet.create({ or: { paddingVertical: spacing.xs } });

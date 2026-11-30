import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Input, Sheet, Text } from '@/components/ui';
import { locateAddress, locateWithGps } from '@/lib/ownerLocation';
import { useAppStore } from '@/store/useAppStore';
import { spacing } from '@/theme';

/** Where to search from: the device position, or an address found by its postal code (no city lists). */
export function LocationSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [street, setStreet] = useState('');
  const [postal, setPostal] = useState('');
  const [busy, setBusy] = useState<'gps' | 'address'>();
  const [error, setError] = useState<string>();
  const [postalError, setPostalError] = useState<string>();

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
    setBusy('address');
    setPostalError(undefined);
    const r = await locateAddress(street, postal);
    setBusy(undefined);
    if (!r.ok) return setPostalError(r.error);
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
      <Input
        label="Code postal"
        value={postal}
        onChangeText={(t) => {
          setPostal(t);
          setPostalError(undefined);
        }}
        placeholder="Ex. 75011 ou 1204"
        keyboardType="number-pad"
        maxLength={6}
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

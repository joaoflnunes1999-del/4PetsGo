import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { OwnerAvatar } from '@/components/owners/OwnerAvatar';
import { ActionSheet, Button, EmptyState, Input, Screen, Tappable, Text } from '@/components/ui';
import { useAppStore } from '@/store/useAppStore';
import { spacing } from '@/theme';

/** Owner profile editing (pencil on the Profil tab): profile photo and first name. */
export default function EditOwnerProfile() {
  const owner = useAppStore((s) => s.owner);
  const [firstName, setFirstName] = useState(owner?.firstName ?? '');
  const [photoUri, setPhotoUri] = useState(owner?.photoUri);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  if (!owner) {
    return (
      <Screen back>
        <EmptyState icon="user-x" title="Profil introuvable" body="Créez d’abord votre profil de propriétaire." />
      </Screen>
    );
  }

  const pick = async (source: 'library' | 'camera') => {
    setPickerOpen(false);
    setError(undefined);
    const perm = source === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setError(source === 'camera' ? 'Autorisez l’accès à l’appareil photo dans les Réglages.' : 'Autorisez l’accès à vos photos dans les Réglages.');
      return;
    }
    const opts = { mediaTypes: ['images'] as ImagePicker.MediaType[], quality: 0.7, allowsEditing: true, aspect: [1, 1] as [number, number] };
    const res = source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (!res.canceled && res.assets?.length) setPhotoUri(res.assets[0].uri);
  };

  const name = firstName.trim();
  const save = async () => {
    setSaving(true);
    await useAppStore.getState().updateOwner({ firstName: name, photoUri });
    setSaving(false);
    router.back();
  };

  return (
    <Screen
      back
      title="Modifier le profil"
      footer={<Button label="Enregistrer" onPress={save} disabled={!name || saving} loading={saving} testID="owner-edit-save" />}>
      <View style={styles.photo}>
        <Tappable accessibilityRole="button" accessibilityLabel="Changer la photo de profil" onPress={() => setPickerOpen(true)} testID="owner-edit-photo">
          <OwnerAvatar owner={{ ...owner, firstName: name || owner.firstName, photoUri }} size={112} />
        </Tappable>
        <Button
          label={photoUri ? 'Changer la photo de profil' : 'Ajouter une photo de profil'}
          variant="ghost"
          size="sm"
          fullWidth={false}
          onPress={() => setPickerOpen(true)}
          style={styles.center}
        />
        {error ? (
          <Text variant="caption" color="danger" align="center">
            {error}
          </Text>
        ) : null}
      </View>
      <Input label="Prénom" value={firstName} onChangeText={setFirstName} maxLength={40} autoComplete="given-name" testID="owner-edit-firstname" />
      <Text variant="caption" color="textMuted">
        Votre nom d’utilisateur, {owner.handle}, est unique et ne change pas.
      </Text>
      <ActionSheet
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Photo de profil"
        actions={[
          { label: 'Prendre une photo', icon: 'camera', onPress: () => pick('camera') },
          { label: 'Choisir dans la photothèque', icon: 'image', onPress: () => pick('library'), testID: 'owner-edit-library' },
        ]}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  photo: { alignItems: 'center', gap: spacing.sm, paddingTop: spacing.md },
  center: { alignSelf: 'center' },
});

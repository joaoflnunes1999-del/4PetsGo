import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';

import { useAppStore } from '@/store/useAppStore';

/** Camera / library import for a pet gallery. Permission prompts use the justifications set in app.json. */
export function usePhotoPicker(petId: string) {
  const addPhotos = useAppStore((s) => s.addPhotos);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const handle = async (result: ImagePicker.ImagePickerResult, kind: 'profile' | 'story' = 'profile') => {
    if (result.canceled || !result.assets?.length) return [];
    setBusy(true);
    try {
      return await addPhotos(
        petId,
        result.assets.map((a) => ({ uri: a.uri, width: a.width, height: a.height })),
        kind,
      );
    } finally {
      setBusy(false);
    }
  };

  /** `single`: one square photo (used for the profile photo). */
  const fromLibrary = async (opts?: { single?: boolean; kind?: 'profile' | 'story'; max?: number }) => {
    setError(undefined);
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setError('Autorisez l’accès à vos photos dans les Réglages pour importer des souvenirs.');
      return [];
    }
    return handle(
      await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.7,
        ...(opts?.single
          ? { allowsEditing: true, aspect: [1, 1] as [number, number] }
          : { allowsMultipleSelection: true, selectionLimit: Math.max(1, Math.min(20, opts?.max ?? 20)), orderedSelection: true }),
      }),
      opts?.kind,
    );
  };

  const fromCamera = async (opts?: { single?: boolean; kind?: 'profile' | 'story' }) => {
    setError(undefined);
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      setError('Autorisez l’accès à l’appareil photo dans les Réglages pour photographier votre animal.');
      return [];
    }
    return handle(
      await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 0.7,
        ...(opts?.single ? { allowsEditing: true, aspect: [1, 1] as [number, number] } : null),
      }),
      opts?.kind,
    );
  };

  return { fromLibrary, fromCamera, error, busy };
}

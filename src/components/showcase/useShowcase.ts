import * as ImagePicker from 'expo-image-picker';
import { useCallback, useEffect, useState } from 'react';

import { addShowcasePhoto, deleteShowcasePhoto, fetchShowcase, type ShowcasePhoto } from '@/lib/remote';
import { isSupabaseConfigured } from '@/lib/supabase';
import { persistPhoto } from '@/store/photoStorage';
import { useAppStore } from '@/store/useAppStore';

export const SHOWCASE_MAX = 12;

/**
 * The gallery of « Ma vitrine »: from the server when signed in (the RLS shows it only while the Pet Sitter is Pro),
 * on this device in the demo (the member's own showcase only).
 */
export function useShowcase(sitterId?: string) {
  const mySitterId = useAppStore((s) => s.mySitter?.id);
  const uid = useAppStore((s) => s.sync?.uid);
  const local = useAppStore((s) => s.myShowcase);
  const live = isSupabaseConfigured && !!uid;
  const mine = !!sitterId && sitterId === mySitterId;
  const [remote, setRemote] = useState<{ id: string; photos: ShowcasePhoto[] }>();

  useEffect(() => {
    if (!live || !sitterId) return;
    let alive = true;
    fetchShowcase(sitterId)
      .then((photos) => {
        if (!alive) return;
        setRemote({ id: sitterId, photos });
        if (mine) useAppStore.getState().setMyShowcase(photos);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [live, sitterId, mine]);

  const photos = live ? (remote && remote.id === sitterId ? remote.photos : mine ? (local ?? []) : []) : mine ? (local ?? []) : [];
  return { photos, live };
}

/** Actions on the member's own showcase (Pro): add from the library, remove. */
export function useShowcaseEditor() {
  const uid = useAppStore((s) => s.sync?.uid);
  const live = isSupabaseConfigured && !!uid;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const add = useCallback(async () => {
    setError(undefined);
    const have = useAppStore.getState().myShowcase ?? [];
    const left = SHOWCASE_MAX - have.length;
    if (left <= 0) return setError('Votre vitrine compte déjà 12 photos.');
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return setError('Autorisez l’accès à vos photos dans les Réglages pour importer des souvenirs.');
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7, allowsMultipleSelection: true, selectionLimit: left });
    if (res.canceled || !res.assets?.length) return;
    setBusy(true);
    try {
      let next = [...have];
      for (const a of res.assets.slice(0, left)) {
        if (live) next = [...next, await addShowcasePhoto(uid!, a.uri)];
        else {
          const id = `sc_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
          next = [...next, { id, uri: await persistPhoto(a.uri, id) }];
        }
        useAppStore.getState().setMyShowcase(next);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }, [live, uid]);

  const remove = useCallback(
    async (photo: ShowcasePhoto) => {
      setError(undefined);
      const have = useAppStore.getState().myShowcase ?? [];
      useAppStore.getState().setMyShowcase(have.filter((p) => p.id !== photo.id));
      try {
        if (live) await deleteShowcasePhoto(photo);
      } catch (e) {
        useAppStore.getState().setMyShowcase(have);
        setError((e as Error).message);
      }
    },
    [live],
  );

  return { add, remove, busy, error };
}

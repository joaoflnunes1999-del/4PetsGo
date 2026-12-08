import * as ImagePicker from 'expo-image-picker';
import { useCallback, useEffect, useState } from 'react';

import { addShowcasePhoto, deleteShowcasePhoto, fetchShowcase, type ShowcasePhoto } from '@/lib/remote';
import { isSupabaseConfigured } from '@/lib/supabase';
import { persistPhoto } from '@/store/photoStorage';
import { useStoryStore } from '@/store/stories';
import { useAppStore } from '@/store/useAppStore';

export const SHOWCASE_MAX = 12;
/** Live stories of a Pet Sitter Pro at most (08/12/2026, `STORIES_FULL` on the server). */
export const STORIES_MAX = 10;

const isStory = (p: ShowcasePhoto) => p.kind === 'story';
const liveStory = (p: ShowcasePhoto, now = Date.now()) => isStory(p) && !!p.expiresAt && Date.parse(p.expiresAt) > now;

/**
 * The gallery of « Ma vitrine » and the live stories (08/12/2026): from the server when signed in (the RLS shows them
 * only while the Pet Sitter is Pro), on this device in the demo (the member's own showcase only).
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

  const all = live ? (remote && remote.id === sitterId ? remote.photos : mine ? (local ?? []) : []) : mine ? (local ?? []) : [];
  return { photos: all.filter((p) => !isStory(p)), stories: all.filter((p) => liveStory(p)), live };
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
    const left = SHOWCASE_MAX - have.filter((p) => !isStory(p)).length;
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
    async (photo: { id: string }): Promise<boolean> => {
      setError(undefined);
      const have = useAppStore.getState().myShowcase ?? [];
      useAppStore.getState().setMyShowcase(have.filter((p) => p.id !== photo.id));
      useStoryStore.getState().markRemoved(photo.id);
      try {
        if (live) await deleteShowcasePhoto(photo.id);
        return true;
      } catch (e) {
        useAppStore.getState().setMyShowcase(have);
        useStoryStore.getState().unmarkRemoved(photo.id);
        setError((e as Error).message);
        return false;
      }
    },
    [live],
  );

  /** A story (Pro, 08/12/2026): one photo, seen 24 h in the feed of the members within 30 km. */
  const addStory = useCallback(async (): Promise<ShowcasePhoto | undefined> => {
    setError(undefined);
    const have = (useAppStore.getState().myShowcase ?? []).filter((p) => !isStory(p) || liveStory(p));
    if (have.filter(isStory).length >= STORIES_MAX) {
      setError('Vous avez déjà 10 stories en ligne. Attendez qu’une story expire.');
      return undefined;
    }
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setError('Autorisez l’accès à vos photos dans les Réglages pour importer des souvenirs.');
      return undefined;
    }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (res.canceled || !res.assets?.[0]) return undefined;
    setBusy(true);
    try {
      const a = res.assets[0];
      let story: ShowcasePhoto;
      if (live) story = await addShowcasePhoto(uid!, a.uri, undefined, 'story');
      else {
        const id = `st_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
        const now = new Date();
        story = { id, uri: await persistPhoto(a.uri, id), kind: 'story', createdAt: now.toISOString(), expiresAt: new Date(now.getTime() + 24 * 3600_000).toISOString() };
      }
      useAppStore.getState().setMyShowcase([...have, story]);
      return story;
    } catch (e) {
      setError((e as Error).message);
      return undefined;
    } finally {
      setBusy(false);
    }
  }, [live, uid]);

  return { add, addStory, remove, busy, error };
}

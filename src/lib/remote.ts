/**
 * Reads and writes the member's account on Supabase (profiles, sitter profile, personal details, pets, care sheets,
 * photos and avatars). Every request goes through the throttled client of lib/supabase.ts and the RLS of the
 * database; rows are built by features/sync (pure, tested).
 */
import type { SyncOp } from '@/features/sync/plan';
import {
  avatarPath,
  type PersonalRow,
  type PetCareRow,
  type PetRow,
  type PhotoRow,
  type ProfileRow,
  type ServiceRow,
  type SitterRow,
} from '@/features/sync/rows';

import { supabase } from './supabase';

const SIGNED_URL_SECONDS = 60 * 60 * 24 * 7;

export async function currentUser(): Promise<{ id: string; email?: string } | undefined> {
  if (!supabase) return undefined;
  const { data } = await supabase.auth.getSession();
  const u = data.session?.user;
  return u ? { id: u.id, email: u.email ?? undefined } : undefined;
}

export async function signOutRemote(): Promise<void> {
  await supabase?.auth.signOut();
}

function fail(error: { message?: string; code?: string } | null, what: string): void {
  if (error) throw Object.assign(new Error(`${what}: ${error.message ?? 'error'}`), { code: error.code });
}

/** Picked photo (file://, data:, blob:) → bytes for Storage. */
async function bytesOf(uri: string): Promise<Blob> {
  const res = await fetch(uri);
  return res.blob();
}

/** Runs one op; returns the server's username when the profile was created (it may differ from the local one). */
export async function runOp(op: SyncOp): Promise<{ handle?: string } | void> {
  const db = supabase!;
  switch (op.kind) {
    case 'profile': {
      if (op.insert) {
        let { error } = await db.from('profiles').insert(op.row);
        // Username taken by someone else: the server picks one from the first name.
        if (error && /HANDLE_TAKEN|profiles_handle_unique|duplicate key.*handle/i.test(error.message)) {
          ({ error } = await db.from('profiles').insert({ ...op.row, handle: null }));
        }
        // Already created (another device, or a retry): update instead.
        if (error && /duplicate key|profiles_pkey/i.test(error.message)) {
          const { handle: _h, id, ...rest } = op.row;
          ({ error } = await db.from('profiles').update(rest).eq('id', id));
        }
        fail(error, 'profile');
        const { data } = await db.from('profiles').select('handle').eq('id', op.row.id).maybeSingle();
        return { handle: (data as { handle?: string } | null)?.handle };
      }
      const { handle: _h, id, ...rest } = op.row; // the username never changes after sign-up
      const { error } = await db.from('profiles').update(rest).eq('id', id);
      fail(error, 'profile');
      return;
    }
    case 'sitter': {
      const { error } = await db.from('sitter_profiles').upsert(op.row);
      fail(error, 'sitter');
      const types = op.services.map((s) => s.type);
      if (op.services.length) fail((await db.from('sitter_services').upsert(op.services)).error, 'services');
      let del = db.from('sitter_services').delete().eq('sitter_id', op.row.id);
      if (types.length) del = del.not('type', 'in', `(${types.join(',')})`);
      fail((await del).error, 'services');
      return;
    }
    case 'personal':
      fail((await db.from('personal_details').upsert(op.row)).error, 'personal');
      return;
    case 'avatar': {
      const user = await currentUser();
      if (!user) return;
      const path = avatarPath(user.id);
      fail((await db.storage.from('avatars').upload(path, await bytesOf(op.uri), { upsert: true, contentType: 'image/jpeg' })).error, 'avatar');
      fail((await db.from('profiles').update({ avatar_path: path }).eq('id', user.id)).error, 'avatar');
      return;
    }
    case 'pet':
      fail((await db.from('pets').upsert(op.row)).error, 'pet');
      return;
    case 'care':
      fail((await db.from('pet_care').upsert(op.row)).error, 'care');
      return;
    case 'photo': {
      if (op.upload) {
        const up = await db.storage.from('pet-photos').upload(op.row.storage_path, await bytesOf(op.uri), { upsert: true, contentType: 'image/jpeg' });
        fail(up.error, 'photo');
      }
      fail((await db.from('pet_photos').upsert(op.row)).error, 'photo');
      return;
    }
    case 'deletePhoto':
      fail((await db.from('pet_photos').delete().eq('id', op.remoteId)).error, 'photo');
      if (op.path) await db.storage.from('pet-photos').remove([op.path]);
      return;
    case 'deletePet':
      fail((await db.from('pets').delete().eq('id', op.remoteId)).error, 'pet');
      return;
  }
}

async function signedUrls(bucket: string, paths: string[]): Promise<Record<string, string>> {
  if (!paths.length) return {};
  const { data } = await supabase!.storage.from(bucket).createSignedUrls(paths, SIGNED_URL_SECONDS);
  const out: Record<string, string> = {};
  (data ?? []).forEach((d) => {
    if (d.path && d.signedUrl) out[d.path] = d.signedUrl;
  });
  return out;
}

export type RemoteAccount = {
  profile: ProfileRow;
  avatarUrl?: string;
  sitter?: SitterRow;
  services: ServiceRow[];
  personal?: PersonalRow;
  pets: PetRow[];
  care: PetCareRow[];
  photos: (PhotoRow & { url: string })[];
};

/** The member's whole account, or undefined when the profile does not exist yet. */
export async function fetchAccount(uid: string): Promise<RemoteAccount | undefined> {
  const db = supabase!;
  const { data: profile, error } = await db.from('profiles').select('*').eq('id', uid).maybeSingle();
  fail(error, 'profile');
  if (!profile) return undefined;
  const p = profile as ProfileRow;
  const [sitter, services, personal, pets, photos] = await Promise.all([
    db.from('sitter_profiles').select('*').eq('id', uid).maybeSingle(),
    db.from('sitter_services').select('*').eq('sitter_id', uid),
    db.from('personal_details').select('id,last_name,birth_date,phone').eq('id', uid).maybeSingle(),
    db.from('pets').select('*').eq('owner_id', uid).order('created_at'),
    db.from('pet_photos').select('*').eq('owner_id', uid).order('created_at'),
  ]);
  const petRows = (pets.data ?? []) as PetRow[];
  const care = petRows.length ? ((await db.from('pet_care').select('*').in('pet_id', petRows.map((x) => x.id))).data ?? []) as PetCareRow[] : [];
  const photoRows = (photos.data ?? []) as PhotoRow[];
  const urls = await signedUrls('pet-photos', photoRows.map((x) => x.storage_path));
  const avatar = p.avatar_path ? (await signedUrls('avatars', [p.avatar_path]))[p.avatar_path] : undefined;
  return {
    profile: p,
    avatarUrl: avatar,
    sitter: (sitter.data ?? undefined) as SitterRow | undefined,
    services: (services.data ?? []) as ServiceRow[],
    personal: (personal.data ?? undefined) as PersonalRow | undefined,
    pets: petRows,
    care,
    photos: photoRows.filter((x) => urls[x.storage_path]).map((x) => ({ ...x, url: urls[x.storage_path] })),
  };
}

/** Fresh signed URLs for photos already on the server (they last a week). */
export const refreshPhotoUrls = (paths: string[]) => signedUrls('pet-photos', paths);

export type RemoteSitter = { profile: ProfileRow; sitter: SitterRow; services: ServiceRow[]; avatarUrl?: string };

/** Pet Sitters shown in search (public profiles of signed-in members, RLS). */
export async function fetchSitters(): Promise<RemoteSitter[]> {
  const db = supabase!;
  const { data: sitters, error } = await db.from('sitter_profiles').select('*').limit(500);
  fail(error, 'sitters');
  const rows = (sitters ?? []) as SitterRow[];
  if (!rows.length) return [];
  const ids = rows.map((s) => s.id);
  const [profiles, services] = await Promise.all([
    db.from('profiles').select('*').in('id', ids),
    db.from('sitter_services').select('*').in('sitter_id', ids),
  ]);
  const byId = new Map(((profiles.data ?? []) as ProfileRow[]).map((p) => [p.id, p]));
  const avatars = await signedUrls('avatars', [...byId.values()].map((p) => p.avatar_path).filter((x): x is string => !!x));
  return rows
    .filter((s) => byId.has(s.id))
    .map((s) => {
      const profile = byId.get(s.id)!;
      return { profile, sitter: s, services: (services.data ?? []) as ServiceRow[], avatarUrl: profile.avatar_path ? avatars[profile.avatar_path] : undefined };
    });
}

/** Days already taken by missions, per Pet Sitter (only the days: public.sitter_booked_days). */
export async function fetchBookedDays(sitterIds: string[]): Promise<Record<string, string[]>> {
  if (!sitterIds.length) return {};
  const { data, error } = await supabase!.rpc('sitter_booked_days', { p_sitter_ids: sitterIds });
  fail(error, 'booked days');
  const out: Record<string, string[]> = {};
  ((data ?? []) as { sitter_id: string; day: string }[]).forEach((r) => (out[r.sitter_id] ??= []).push(r.day));
  return out;
}

/**
 * "Supprimer mon compte et mes données": photos and avatar leave Storage, then the profile (the database cascades
 * to pets, photos, sitter profile and personal details). The sign-in itself (auth.users) is removed by the
 * service role only, from an Edge Function.
 */
export async function deleteRemoteAccount(uid: string, photoPaths: string[]): Promise<void> {
  const db = supabase!;
  if (photoPaths.length) await db.storage.from('pet-photos').remove(photoPaths);
  await db.storage.from('avatars').remove([avatarPath(uid)]);
  fail((await db.from('profiles').delete().eq('id', uid)).error, 'profile');
}

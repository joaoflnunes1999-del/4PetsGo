/**
 * Reads and writes the member's account on Supabase (profiles, sitter profile, personal details, pets, care sheets,
 * photos and avatars). Every request goes through the throttled client of lib/supabase.ts and the RLS of the
 * database; rows are built by features/sync (pure, tested).
 */
import { addressFromRow, type AddressRow, type MemberAddress } from '@/features/address/memberAddress';
import type { BookingRequest, CareFile, DayLoad, GeoPoint, PetProfile, ServiceType, Species } from '@/domain/types';
import { cardFromRow, type PublicSitterCard, type PublicSitterRow } from '@/features/sitters/publicSearch';
import { sheetsFromJson, type MissionCareSheet } from '@/features/care/careSheet';
import type { ChatFile, MissionChat } from '@/features/chat/types';
import type { ServerMissionMoney } from '@/features/wallet/wallet';
import { likeFromRow, showcaseLikeFromRow, type LikeActivity, type LikeRow, type ShowcaseLikeRow } from '@/features/likes/likes';
import { statsFromJson, type SitterStats, type StatsPeriod } from '@/features/stats/sitterStats';
import { chatFromRows, type EventRow, type FirstNightRow, type MessageRow, type MissionRow, type ReadRow, type ReviewRow, type TrialReportRow, type WalkUpdateRow } from '@/features/sync/missionRows';
import type { SyncOp } from '@/features/sync/plan';
import {
  requestsFromRows,
  serverErrorMessage,
  type MissionRefRow,
  type OfferRow,
  type OwnerRow,
  type PetSummaryRow,
  type RequestPetRow,
  type RequestRow,
  type ThreadRow,
} from '@/features/sync/requestRows';
import {
  avatarPath,
  type PersonalRow,
  type CareFileRow,
  type PetCareRow,
  type PetRow,
  type PhotoRow,
  type ProfileRow,
  type ServiceRow,
  type SitterRow,
} from '@/features/sync/rows';

import { cleanText } from '@/features/security/sanitize';
import { PENDING_KEY } from '@/features/account/pendingSignup';
import type { ExtraPrices, RequestExtra } from '@/features/extras/extras';

import AsyncStorage from '@react-native-async-storage/async-storage';

import { SIGNED_URL_SECONDS, splitCached, withSigned, type SignedCache } from '@/features/media/signedUrlCache';

import { photoBytes, thumbBytes } from './imageBytes';
import { thumbPathOf } from '@/features/media/resize';
import { markSigningOut, supabase } from './supabase';


export async function currentUser(): Promise<{ id: string; email?: string; metadata?: Record<string, unknown> } | undefined> {
  if (!supabase) return undefined;
  const { data } = await supabase.auth.getSession();
  const u = data.session?.user;
  return u ? { id: u.id, email: u.email ?? undefined, metadata: u.user_metadata } : undefined;
}

/** The sign-up copy kept in the account is removed once the profile is on the server. */
export async function clearPendingSignup(): Promise<void> {
  await supabase!.auth.updateUser({ data: { [PENDING_KEY]: null } }).catch(() => undefined);
}

export async function signOutRemote(): Promise<void> {
  markSigningOut(true);
  try {
    await supabase?.auth.signOut();
  } finally {
    setTimeout(() => markSigningOut(false), 1000);
  }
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
    case 'address':
      fail((await db.from('member_addresses').upsert(op.row)).error, 'address');
      return;
    case 'area':
      if (op.row) fail((await db.from('member_areas').upsert(op.row)).error, 'area');
      else fail((await db.from('member_areas').delete().eq('member_id', (await currentUser())?.id ?? '')).error, 'area');
      return;
    case 'avatar': {
      const user = await currentUser();
      if (!user) return;
      const path = avatarPath(user.id);
      fail((await db.storage.from('avatars').upload(path, await photoBytes(op.uri), { upsert: true, contentType: 'image/jpeg' })).error, 'avatar');
      forgetSigned('avatars', path);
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
        const up = await db.storage.from('pet-photos').upload(op.row.storage_path, await photoBytes(op.uri), { upsert: true, contentType: 'image/jpeg' });
        fail(up.error, 'photo');
        if (op.row.thumb_path) {
          const th = await db.storage.from('pet-photos').upload(op.row.thumb_path, await thumbBytes(op.uri), { upsert: true, contentType: 'image/jpeg' });
          fail(th.error, 'photo');
        }
      }
      fail((await db.from('pet_photos').upsert(op.row)).error, 'photo');
      return;
    }
    case 'deletePhoto':
      fail((await db.from('pet_photos').delete().eq('id', op.remoteId)).error, 'photo');
      if (op.path) await db.storage.from('pet-photos').remove([op.path, thumbPathOf(op.path)]);
      return;
    case 'deletePet':
      fail((await db.from('pets').delete().eq('id', op.remoteId)).error, 'pet');
      return;
  }
}

// Signed URLs are kept and reused until close to expiry (cost audit): the same photo keeps the same URL, so it is
// downloaded once and then served from the cache, instead of again after every refresh.
const SIGNED_CACHE_KEY = '4petsgo-signed-urls-v1';
let signedCache: SignedCache | undefined;
async function loadSignedCache(): Promise<SignedCache> {
  if (signedCache) return signedCache;
  try {
    signedCache = JSON.parse((await AsyncStorage.getItem(SIGNED_CACHE_KEY)) ?? '{}') as SignedCache;
  } catch {
    signedCache = {};
  }
  return signedCache;
}
/** A file this member just replaced (same path) gets a fresh URL next time. */
function forgetSigned(bucket: string, path: string) {
  if (signedCache) delete signedCache[`${bucket}/${path}`];
}

async function signedUrls(bucket: string, paths: string[]): Promise<Record<string, string>> {
  if (!paths.length) return {};
  const now = Date.now();
  const { hits, missing } = splitCached(await loadSignedCache(), bucket, paths, now);
  if (!missing.length) return hits;
  const { data } = await supabase!.storage.from(bucket).createSignedUrls(missing, SIGNED_URL_SECONDS);
  const fresh: Record<string, string> = {};
  (data ?? []).forEach((d) => {
    if (d.path && d.signedUrl) fresh[d.path] = d.signedUrl;
  });
  signedCache = withSigned(signedCache ?? {}, bucket, fresh, now);
  void AsyncStorage.setItem(SIGNED_CACHE_KEY, JSON.stringify(signedCache)).catch(() => undefined);
  return { ...hits, ...fresh };
}

export type RemoteAccount = {
  profile: ProfileRow;
  avatarUrl?: string;
  sitter?: SitterRow;
  services: ServiceRow[];
  personal?: PersonalRow;
  address?: AddressRow;
  area?: { lat: number; lng: number };
  pets: PetRow[];
  care: PetCareRow[];
  careFiles: CareFileRow[];
  photos: (PhotoRow & { url: string })[];
  /** The Pet Sitter's business and the register's last answer (statut professionnel, 29/12/2026). */
  business?: { country: string; number: string; name: string; verified: boolean; failure: string | null };
  /** The Pet Sitter's tax number (DAC7, 29/12/2026): read by them only. */
  tax?: { country: string; tin: string };
};

/** The member's whole account, or undefined when the profile does not exist yet. */
export async function fetchAccount(uid: string): Promise<RemoteAccount | undefined> {
  const db = supabase!;
  // All in one round trip (the profile with the rest: sign-in waits for this; speed review of 30/12/2026).
  const [profileRes, sitter, services, personal, address, area, pets, photos, business, tax] = await Promise.all([
    db.from('profiles').select('*').eq('id', uid).maybeSingle(),
    db.from('sitter_profiles').select('*').eq('id', uid).maybeSingle(),
    db.from('sitter_services').select('*').eq('sitter_id', uid),
    db.from('personal_details').select('id,last_name,birth_date,phone,civility').eq('id', uid).maybeSingle(),
    db.from('member_addresses').select('member_id,street,postal_code,town,country').eq('member_id', uid).maybeSingle(),
    db.from('member_areas').select('lat,lng').eq('member_id', uid).maybeSingle(),
    db.from('pets').select('*').eq('owner_id', uid).order('created_at'),
    db.from('pet_photos').select('*').eq('owner_id', uid).order('created_at'),
    db.from('sitter_business').select('country,number,name,verified,failure').eq('profile_id', uid).maybeSingle(),
    db.from('sitter_tax').select('country,tin').eq('profile_id', uid).maybeSingle(),
  ]);
  fail(profileRes.error, 'profile');
  if (!profileRes.data) return undefined;
  const p = profileRes.data as ProfileRow;
  const petRows = (pets.data ?? []) as PetRow[];
  const petIds = petRows.map((x) => x.id);
  const [careRes, filesRes] = petIds.length
    ? await Promise.all([
        db.from('pet_care').select('*').in('pet_id', petIds),
        db.from('pet_care_files').select('id,pet_id,storage_path,file_name,mime,size_bytes').in('pet_id', petIds).order('created_at'),
      ])
    : [{ data: [] }, { data: [] }];
  const care = (careRes.data ?? []) as PetCareRow[];
  const careFiles = (filesRes.data ?? []) as CareFileRow[];
  const photoRows = (photos.data ?? []) as PhotoRow[];
  // Both signed at once (sign-in waits for this).
  const [urls, avatarUrls] = await Promise.all([
    signedUrls('pet-photos', photoRows.map((x) => x.storage_path)),
    p.avatar_path ? signedUrls('avatars', [p.avatar_path]) : Promise.resolve({} as Record<string, string>),
  ]);
  const avatar = p.avatar_path ? avatarUrls[p.avatar_path] : undefined;
  return {
    profile: p,
    avatarUrl: avatar,
    sitter: (sitter.data ?? undefined) as SitterRow | undefined,
    services: (services.data ?? []) as ServiceRow[],
    personal: (personal.data ?? undefined) as PersonalRow | undefined,
    address: (address.data ?? undefined) as AddressRow | undefined,
    area: (area.data ?? undefined) as { lat: number; lng: number } | undefined,
    business: (business.data ?? undefined) as RemoteAccount['business'],
    tax: (tax.data ?? undefined) as RemoteAccount['tax'],
    pets: petRows,
    care,
    careFiles,
    // An expired story is erased by the server within the hour: never brought back to the device.
    photos: photoRows
      .filter((x) => urls[x.storage_path] && !(x.kind === 'story' && x.expires_at && Date.parse(x.expires_at) <= Date.now()))
      .map((x) => ({ ...x, url: urls[x.storage_path] })),
  };
}

/** Fresh signed URLs for photos already on the server (they last a week). */
export const refreshPhotoUrls = (paths: string[]) => signedUrls('pet-photos', paths);

export type RemoteSitter = { profile: ProfileRow; sitter: SitterRow; services: ServiceRow[]; avatarUrl?: string };

/**
 * Pet Sitters shown in search (public profiles of signed-in members, RLS), with what each coming day holds for
 * them and for `uid` (their agenda when they are a Pet Sitter), read in the same round trip as their profiles.
 */
export async function fetchSitters(uid: string): Promise<{ sitters: RemoteSitter[]; loads: Record<string, Record<string, DayLoad>> }> {
  const db = supabase!;
  const { data: sitters, error } = await db.from('sitter_profiles').select('*').limit(500);
  fail(error, 'sitters');
  const rows = (sitters ?? []) as SitterRow[];
  const ids = rows.map((s) => s.id);
  const [profiles, services, loads] = await Promise.all([
    // Only what a sitter card needs (no other member data is downloaded).
    ids.length ? db.from('profiles').select('id,role,first_name,handle,city_id,country,avatar_path,created_at').in('id', ids).is('deleted_at', null) : Promise.resolve({ data: [] }),
    ids.length ? db.from('sitter_services').select('*').in('sitter_id', ids) : Promise.resolve({ data: [] }),
    fetchDayLoads([...new Set([...ids, uid])]),
  ]);
  const byId = new Map(((profiles.data ?? []) as ProfileRow[]).map((p) => [p.id, p]));
  const avatars = await signedUrls('avatars', [...byId.values()].map((p) => p.avatar_path).filter((x): x is string => !!x));
  return {
    loads,
    sitters: rows
      .filter((s) => byId.has(s.id))
      .map((s) => {
        const profile = byId.get(s.id)!;
        return { profile, sitter: s, services: (services.data ?? []) as ServiceRow[], avatarUrl: profile.avatar_path ? avatars[profile.avatar_path] : undefined };
      }),
  };
}

/** Visitors' search (no account): the cards near a place, from public.public_sitter_cards (no level, no price). */
export async function fetchPublicSitters(at: GeoPoint, service: ServiceType | undefined, dates?: { startDate: string; days: number }): Promise<PublicSitterCard[]> {
  const { data, error } = await supabase!.rpc('public_sitter_cards', {
    p_lat: at.lat,
    p_lng: at.lng,
    p_service: service ?? null,
    ...(dates ? { p_start: dates.startDate, p_days: dates.days } : {}),
  });
  fail(error, 'public sitters');
  const rows = (data ?? []) as PublicSitterRow[];
  const avatars = await signedUrls('avatars', rows.map((r) => r.avatar_path).filter((x): x is string => !!x));
  return rows.map((r) => cardFromRow(r, r.avatar_path ? avatars[r.avatar_path] : undefined));
}

/** What each coming day holds, per Pet Sitter (stays, visits, walks: public.sitter_day_loads; no request). */
async function fetchDayLoads(sitterIds: string[]): Promise<Record<string, Record<string, DayLoad>>> {
  if (!sitterIds.length) return {};
  const { data, error } = await supabase!.rpc('sitter_day_loads', { p_sitter_ids: sitterIds });
  fail(error, 'day loads');
  const out: Record<string, Record<string, DayLoad>> = {};
  ((data ?? []) as { sitter_id: string; day: string; boarding: boolean; visits: number; walks: number }[]).forEach(
    (r) => ((out[r.sitter_id] ??= {})[r.day] = { boarding: r.boarding, visits: r.visits, walks: r.walks }),
  );
  return out;
}

/** Pro: requests covering each coming day in the sitter's area (counts only: public.my_area_demand). */
export async function fetchAreaDemand(days = 183): Promise<Record<string, number>> {
  const { data, error } = await supabase!.rpc('my_area_demand', { p_days: days });
  if (error) throw new Error(serverErrorMessage(error));
  return Object.fromEntries(((data ?? []) as { day: string; requests: number }[]).map((r) => [r.day, r.requests]));
}

export type CloseAccountResult = { status: 'closed'; missionsClosed: number } | { status: 'wallet_pending'; pendingCents: number; currency: string; missionsClosed: number };

/**
 * "Supprimer mon compte et mes données" (founder's rules, 02/12/2026): the server closes the account first
 * (close_my_account: missions cancelled or ended by the existing rules, the other party alerted, money still due
 * to a Pet Sitter must be transferred first; records kept anonymous). Then the photos and avatar leave Storage,
 * and the sign-in itself is deleted (Edge Function `delete-account`, service role).
 */
export async function closeRemoteAccount(photoPaths: string[], uid: string): Promise<CloseAccountResult> {
  // From now on the server refuses this session (ACCOUNT_DELETED): this device asked for it, it is not « deleted
  // elsewhere ». The flag drops back if the account stays (money still due, error).
  markSigningOut(true);
  try {
    const r = await closeAccountNow(photoPaths, uid);
    if (r.status !== 'closed') markSigningOut(false);
    return r;
  } catch (e) {
    markSigningOut(false);
    throw e;
  }
}

async function closeAccountNow(photoPaths: string[], uid: string): Promise<CloseAccountResult> {
  const db = supabase!;
  // The showcase rows go with the account: their files are listed first, removed once the account is closed.
  const showcase = await db.from('sitter_showcase_photos').select('storage_path').eq('sitter_id', uid);
  const careFiles = await db.from('pet_care_files').select('storage_path').eq('owner_id', uid);
  const proDocuments = await db.from('sitter_documents').select('storage_path').eq('sitter_id', uid);
  const { data, error } = await db.rpc('close_my_account');
  fail(error, 'close account');
  const r = data as { status: string; pending_cents?: number; currency?: string; missions_closed?: number };
  if (r.status === 'wallet_pending') {
    return { status: 'wallet_pending', pendingCents: r.pending_cents ?? 0, currency: r.currency ?? 'EUR', missionsClosed: r.missions_closed ?? 0 };
  }
  // Best effort: the account is closed whatever happens to the files.
  if (photoPaths.length) await db.storage.from('pet-photos').remove(photoPaths.flatMap((x) => [x, thumbPathOf(x)])).catch(() => undefined);
  await db.storage.from('avatars').remove([avatarPath(uid)]).catch(() => undefined);
  const showcasePaths = ((showcase.data ?? []) as { storage_path: string }[]).flatMap((x) => [x.storage_path, thumbPathOf(x.storage_path)]);
  if (showcasePaths.length) await db.storage.from('showcase').remove(showcasePaths).catch(() => undefined);
  const carePaths = ((careFiles.data ?? []) as { storage_path: string }[]).map((x) => x.storage_path);
  if (carePaths.length) await db.storage.from('care-files').remove(carePaths).catch(() => undefined);
  // Professional documents (B2): gone at once; their rows go with the hourly purge.
  const documentPaths = ((proDocuments.data ?? []) as { storage_path: string }[]).map((x) => x.storage_path);
  if (documentPaths.length) await db.storage.from('pro-documents').remove(documentPaths).catch(() => undefined);
  await db.functions.invoke('delete-account', { body: {} }).catch(() => undefined);
  return { status: 'closed', missionsClosed: r.missions_closed ?? 0 };
}

// ---------------------------------------------------------------------------------------------------------------
// Booking requests and negotiation (phase 2, block 2): written only through the server functions (lock, minimum
// price and turns are decided there), read with RLS (the Owner sees their requests, a Pet Sitter the requests sent
// to them).
// ---------------------------------------------------------------------------------------------------------------

/** Owner Club: until when this member is in the Club ('' if never; null if it could not be read). */
export async function fetchClubUntil(uid: string): Promise<string | null> {
  const { data, error } = await supabase!.from('profiles').select('club_until').eq('id', uid).maybeSingle();
  if (error) return null;
  return (data?.club_until as string | null) ?? '';
}

/** Owner: price, fee and Club status of each of their missions (« Mes économies »). */
export type OwnerMissionFee = { requestId: string; priceCents: number; ownerFeeCents: number | null; ownerClub: boolean; status: string; confirmedAt: string | null };
export async function fetchOwnerMissionFees(uid: string): Promise<OwnerMissionFee[]> {
  const { data, error } = await supabase!
    .from('missions')
    .select('request_id,price_cents,owner_fee_cents,owner_club,status,confirmed_at')
    .eq('owner_id', uid)
    .order('confirmed_at', { ascending: false })
    .limit(200);
  fail(error, 'owner missions');
  return ((data ?? []) as { request_id: string; price_cents: number; owner_fee_cents: number | null; owner_club: boolean; status: string; confirmed_at: string | null }[]).map((r) => ({
    requestId: r.request_id,
    priceCents: r.price_cents,
    ownerFeeCents: r.owner_fee_cents,
    ownerClub: r.owner_club,
    status: r.status,
    confirmedAt: r.confirmed_at,
  }));
}

export async function fetchRequests(): Promise<BookingRequest[]> {
  const db = supabase!;
  const { data: reqs, error } = await db.from('booking_requests').select('*').order('created_at', { ascending: false }).limit(200);
  fail(error, 'requests');
  const requests = (reqs ?? []) as RequestRow[];
  if (!requests.length) return [];
  const ids = requests.map((r) => r.id);
  const [threads, offers, requestPets, missions] = await Promise.all([
    db.from('negotiation_threads').select('*').in('request_id', ids),
    db.from('offers').select('*').in('request_id', ids).order('seq'),
    db.from('request_pets').select('*').in('request_id', ids),
    db.from('missions').select('request_id,cancelled_by,cancelled_at,closed_by_account,ended_at').in('request_id', ids),
  ]);
  const petIds = [...new Set(((requestPets.data ?? []) as RequestPetRow[]).map((x) => x.pet_id))];
  const ownerIds = [...new Set(requests.map((r) => r.owner_id))];
  const [pets, owners] = await Promise.all([
    petIds.length ? db.from('pets').select('id,name,species,breed_id,weight_kg').in('id', petIds) : Promise.resolve({ data: [] }),
    db.from('profiles').select('id,first_name,handle,club_until').in('id', ownerIds),
  ]);
  return requestsFromRows({
    requests,
    threads: (threads.data ?? []) as ThreadRow[],
    offers: (offers.data ?? []) as OfferRow[],
    requestPets: (requestPets.data ?? []) as RequestPetRow[],
    pets: (pets.data ?? []) as PetSummaryRow[],
    owners: (owners.data ?? []) as OwnerRow[],
    missions: (missions.data ?? []) as MissionRefRow[],
  });
}

type RpcResult<T> = { ok: true; value: T } | { ok: false; error: string };
async function rpc<T>(name: string, args: Record<string, unknown>): Promise<RpcResult<T>> {
  try {
    const { data, error } = await supabase!.rpc(name, args);
    if (error) return { ok: false, error: serverErrorMessage(error) };
    return { ok: true, value: data as T };
  } catch (e) {
    return { ok: false, error: serverErrorMessage(e as { message?: string }) };
  }
}

export const createBookingRequest = (a: {
  petIds: string[];
  service: string;
  startDate: string;
  days: number;
  sitterIds: string[];
  proposedCents?: number;
  note?: string;
  extras?: RequestExtra[];
  extraPrices?: ExtraPrices;
  trialDate?: string;
  trialCents?: number;
}) =>
  rpc<string>('create_booking_request', {
    p_pet_ids: a.petIds,
    p_service: a.service,
    p_start_date: a.startDate,
    p_days: a.days,
    p_sitter_ids: a.sitterIds,
    p_proposed_cents: a.proposedCents ?? null,
    p_note: a.note ?? null,
    // Sent only with extras, so that a server without them still answers the same request.
    ...(a.extras?.length ? { p_extras: a.extras, p_extra_prices: a.extraPrices ?? {} } : {}),
    // Sent only with a trial night (« Nuit d'essai », boarding).
    ...(a.trialDate && a.trialCents !== undefined ? { p_extras: a.extras ?? [], p_extra_prices: a.extraPrices ?? {}, p_trial_date: a.trialDate, p_trial_cents: a.trialCents } : {}),
  });

export const respondToOfferRemote = (a: {
  requestId: string;
  sitterId: string;
  action: 'accept' | 'decline' | 'counter' | 'accept_free_trial' | 'accept_without_trial';
  priceCents?: number;
  message?: string;
  extraPrices?: ExtraPrices;
  trialCents?: number;
}) =>
  rpc<string>('respond_to_offer', {
    p_request_id: a.requestId,
    p_sitter_id: a.sitterId,
    p_action: a.action,
    p_price_cents: a.priceCents ?? null,
    p_message: a.message ?? null,
    ...(a.extraPrices && Object.keys(a.extraPrices).length ? { p_extra_prices: a.extraPrices } : {}),
    ...(a.trialCents !== undefined ? { p_extra_prices: a.extraPrices ?? null, p_trial_cents: a.trialCents } : {}),
  });

export const cancelBookingRequestRemote = (requestId: string) => rpc<null>('cancel_booking_request', { p_request_id: requestId });

/**
 * Live changes on requests, threads and offers (Supabase Realtime, filtered by the same RLS): `onChange` runs on
 * every change the member is allowed to see, and each time the channel is (re)subscribed, so what changed while
 * the connection was down is read once. Returns the unsubscribe function.
 */
/** A (re)subscribed channel reads once what may have changed while it was not listening. */
const onSubscribed = (onChange: () => void) => (status: string) => {
  if (status === 'SUBSCRIBED') onChange();
};

export function watchRequests(uid: string, onChange: () => void): () => void {
  const db = supabase!;
  const channel = db
    .channel(`requests-${uid}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'booking_requests' }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'negotiation_threads' }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'offers' }, onChange)
    .subscribe(onSubscribed(onChange));
  return () => {
    void db.removeChannel(channel);
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Mission chat (phase 2, block 3): missions, messages, events, First Night Update, reviews and read receipts.
// ---------------------------------------------------------------------------------------------------------------

/** Codes read once per mission and kept for the session (the drop-off code never changes; the pick-up code once made). */
const codeCache = new Map<string, string>();

/** What the chats need from the requests and the Pet Sitters, which are read at the same time as the missions. */
export type MissionChatContext = {
  /** Names the pets of each request (system messages "Teddy a été remis…"). */
  petNames: Record<string, string>;
  withoutCodes: Set<string>;
  /** Dog walks: request id → number of walks (Walk Updates). */
  walks: Map<string, number>;
  /** Pet Sitters' usernames by id (« @Ines41 a lu la fiche de soins »). */
  sitterHandles: Record<string, string>;
};

/**
 * Every confirmed mission of the member (RLS: the Owner's and the Pet Sitter's), as chats. The missions and their
 * messages are read without waiting for the requests (speed review of 30/12/2026); `context`, built from the
 * requests and the Pet Sitters, is awaited only to name and finish the chats.
 */
export async function fetchMissionChats(uid: string, context: Promise<MissionChatContext>): Promise<MissionChat[]> {
  const db = supabase!;
  const { data, error } = await db
    .from('missions')
    .select('id,request_id,owner_id,sitter_id,status,confirmed_at,started_at,ended_at,created_at,finish_requested_at,finish_reason,trial_date,trial_cents,trial_status,care_read_at')
    .in('status', ['confirmed', 'in_progress', 'completed'])
    .order('created_at', { ascending: false })
    .limit(100);
  fail(error, 'missions');
  const missions = (data ?? []) as MissionRow[];
  if (!missions.length) return [];
  const ids = missions.map((m) => m.id);
  const trialIds = missions.filter((m) => m.trial_date).map((m) => m.id);
  // Pet Sitter: the care sheets to read (alert only when there is something to see).
  const toRead = missions.some((m) => m.sitter_id === uid && !m.care_read_at && (m.status === 'confirmed' || m.status === 'in_progress'));
  const [messages, events, nights, reviews, reads, walkRes, trialRes, unreadCare] = await Promise.all([
    db.from('messages').select('*').in('mission_id', ids).order('created_at').limit(5000),
    db.from('mission_events').select('id,mission_id,kind,payload,created_at').in('mission_id', ids).order('id').limit(2000),
    db.from('first_night_reports').select('mission_id,night,morning,comment,photo_path,created_at,liked_at').in('mission_id', ids),
    db.from('reviews').select('mission_id,author_role,criteria,rating,comment,created_at').in('mission_id', ids),
    db.from('mission_reads').select('mission_id,member_id,read_at').in('mission_id', ids),
    // Every mission (only walks have some): no wait for the requests to know which ones are walks.
    db.from('walk_updates').select('mission_id,walk_index,pee,poo,mood,dogs,comment,photo_path,duration_min,reward,created_at,liked_at').in('mission_id', ids),
    trialIds.length
      ? db.from('trial_night_reports').select('mission_id,slept,ate,mood,comment,created_at').in('mission_id', trialIds)
      : Promise.resolve({ data: [] as TrialReportRow[], error: null }),
    toRead ? fetchUnreadCareMissions() : Promise.resolve([] as string[]),
  ]);
  const trialRows = (trialRes.error ? [] : (trialRes.data ?? [])) as TrialReportRow[];
  // An older server without Walk Updates answers an error: the chats still load.
  const walkRows = (walkRes.error ? [] : (walkRes.data ?? [])) as WalkUpdateRow[];
  fail(messages.error ?? events.error, 'chat');
  const msgRows = (messages.data ?? []) as MessageRow[];
  const nightRows = (nights.data ?? []) as FirstNightRow[];
  const paths = [...msgRows.map((m) => m.attachment_path), ...nightRows.map((n) => n.photo_path), ...walkRows.map((w) => w.photo_path)].filter(
    (p): p is string => !!p,
  );
  const [fileUrls, { petNames, withoutCodes, walks, sitterHandles }] = await Promise.all([
    paths.length ? signedUrls('mission-files', paths) : Promise.resolve({} as Record<string, string>),
    context,
  ]);

  // Codes through their RPCs only: the Owner's drop-off code before the hand-over, the sitter's pick-up code during.
  await Promise.all(
    missions.map(async (m) => {
      const key = `${m.id}:${m.owner_id === uid ? 'drop' : 'pick'}`;
      if (codeCache.has(key)) return;
      if (withoutCodes.has(m.request_id)) return;
      if (m.owner_id === uid && m.status === 'confirmed') {
        const { data: code } = await db.rpc('get_dropoff_code', { p_mission_id: m.id });
        if (typeof code === 'string') codeCache.set(key, code);
      } else if (m.sitter_id === uid && m.status === 'in_progress') {
        const { data: code } = await db.rpc('get_pickup_code', { p_mission_id: m.id });
        if (typeof code === 'string' && code) codeCache.set(key, code);
      }
    }),
  );

  return missions
    .map((m) =>
      chatFromRows({
        mission: m,
        messages: msgRows.filter((x) => x.mission_id === m.id),
        events: ((events.data ?? []) as EventRow[]).filter((x) => x.mission_id === m.id),
        firstNight: nightRows.find((x) => x.mission_id === m.id),
        reviews: ((reviews.data ?? []) as ReviewRow[]).filter((x) => x.mission_id === m.id),
        reads: ((reads.data ?? []) as ReadRow[]).filter((x) => x.mission_id === m.id),
        fileUrls,
        petName: petNames[m.request_id] || 'L’animal',
        withoutCodes: withoutCodes.has(m.request_id),
        walk: walks.has(m.request_id) ? { total: walks.get(m.request_id) ?? 1, updates: walkRows.filter((w) => w.mission_id === m.id) } : undefined,
        trialReport: trialRows.find((x) => x.mission_id === m.id),
        dropoffCode: codeCache.get(`${m.id}:drop`),
        pickupCode: codeCache.get(`${m.id}:pick`),
        sitterHandle: sitterHandles[m.sitter_id],
        careToSee: unreadCare.includes(m.id),
      }),
    )
    .filter((c): c is MissionChat => !!c);
}

/** The mission of a request (the Owner confirms it from the request screen). */
export async function missionIdOf(requestId: string): Promise<string | undefined> {
  const { data } = await supabase!.from('missions').select('id').eq('request_id', requestId).maybeSingle();
  return (data as { id?: string } | null)?.id;
}

export const submitTrialReportRemote = (missionId: string, r: { slept: string; ate: string; mood: string; comment?: string }) =>
  rpc<null>('submit_trial_report', { p_mission_id: missionId, p_slept: r.slept, p_ate: r.ate, p_mood: r.mood, p_comment: r.comment ?? null });
export const continueAfterTrialRemote = (missionId: string) => rpc<null>('continue_after_trial', { p_mission_id: missionId });

export const cancelMissionRemote = (missionId: string, reason: string) =>
  rpc<null>('cancel_mission', { p_mission_id: missionId, p_reason: reason });
export const confirmMissionRemote = (missionId: string) => rpc<null>('confirm_mission', { p_mission_id: missionId });
export const enterDropoffRemote = (missionId: string, code: string) =>
  rpc<'started' | 'invalid' | 'locked_out'>('enter_dropoff_code', { p_mission_id: missionId, p_code: code });
export async function generatePickupRemote(missionId: string, reason: string) {
  const res = await rpc<string>('generate_pickup_code', { p_mission_id: missionId, p_reason: reason });
  if (res.ok) codeCache.set(`${missionId}:pick`, res.value);
  return res;
}
export const enterPickupRemote = (missionId: string, code: string) =>
  rpc<'completed' | 'invalid' | 'locked_out'>('enter_pickup_code', { p_mission_id: missionId, p_code: code });
// Visits and walks (no codes): the Pet Sitter starts and ends, the Owner confirms (or the mission ends 24 h later).
export const startMissionNowRemote = (missionId: string) => rpc<'started'>('start_mission_now', { p_mission_id: missionId });
export const requestMissionEndRemote = (missionId: string, reason: string) =>
  rpc<string>('request_mission_end', { p_mission_id: missionId, p_reason: reason });
export const confirmMissionEndRemote = (missionId: string) => rpc<'completed'>('confirm_mission_end', { p_mission_id: missionId });
export const markMissionReadRemote = (missionId: string) => rpc<string>('mark_mission_read', { p_mission_id: missionId });
export const submitWalkUpdateRemote = (a: {
  missionId: string;
  index: number;
  pee: boolean;
  poo: boolean;
  mood: string;
  dogs: string;
  comment?: string;
  photoPath?: string;
  durationMin?: number;
}) =>
  rpc<number>('submit_walk_update', {
    p_mission_id: a.missionId,
    p_walk_index: a.index,
    p_pee: a.pee,
    p_poo: a.poo,
    p_mood: a.mood,
    p_dogs: a.dogs,
    p_comment: a.comment ?? null,
    p_photo_path: a.photoPath ?? null,
    p_duration_min: a.durationMin ?? null,
  });

export const submitFirstNightRemote = (a: { missionId: string; night: string; morning: string; comment?: string; photoPath?: string }) =>
  rpc<null>('submit_first_night_update', { p_mission_id: a.missionId, p_night: a.night, p_morning: a.morning, p_comment: a.comment ?? null, p_photo_path: a.photoPath ?? null });
export const submitReviewRemote = (missionId: string, criteria: Record<string, number>, comment?: string) =>
  rpc<null>('submit_review', { p_mission_id: missionId, p_criteria: criteria, p_comment: comment ?? null });

/** A chat message (text, or a file already uploaded to mission-files). RLS: a party of an active mission. */
export async function sendMessageRemote(a: { missionId: string; uid: string; body?: string; file?: { path: string; name: string; mime: string; size?: number } }) {
  const { error } = await supabase!.from('messages').insert({
    mission_id: a.missionId,
    sender_id: a.uid,
    body: a.body ?? null,
    attachment_path: a.file?.path ?? null,
    attachment_name: a.file?.name ?? null,
    attachment_mime: a.file?.mime ?? null,
    attachment_size: a.file?.size ?? null,
  });
  return error ? { ok: false as const, error: serverErrorMessage(error) } : { ok: true as const };
}

/** Uploads a chat file to `mission-files/{mission}/{uuid}-{name}` (20 MB at most, types allowed by the bucket). */
export async function uploadMissionFile(missionId: string, file: ChatFile): Promise<{ ok: true; path: string } | { ok: false; error: string }> {
  const safe = file.name.replace(/[^\w.-]+/g, '_').slice(-80) || 'fichier';
  const path = `${missionId}/${globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36)}-${safe}`;
  try {
    // Chat photos are made smaller like the others (documents are sent as they are).
    const photo = /^image\/(jpeg|png|webp|heic)$/.test(file.mime);
    const body = photo ? await photoBytes(file.uri) : await bytesOf(file.uri);
    const { error } = await supabase!.storage.from('mission-files').upload(path, body, { contentType: photo ? 'image/jpeg' : file.mime, upsert: false });
    if (error) return { ok: false, error: 'Le fichier n’a pas pu être envoyé. Réessayez.' };
    return { ok: true, path };
  } catch {
    return { ok: false, error: 'Le fichier n’a pas pu être envoyé. Réessayez.' };
  }
}

/** Live chat: any change of the member's missions, messages, events, First Night Update, reviews or reads. */
export function watchMissions(uid: string, onChange: () => void): () => void {
  const db = supabase!;
  let channel = db.channel(`missions-${uid}`);
  for (const table of ['missions', 'messages', 'mission_events', 'first_night_reports', 'reviews', 'mission_reads', 'walk_updates', 'trial_night_reports']) {
    channel = channel.on('postgres_changes', { event: '*', schema: 'public', table }, onChange);
  }
  channel.subscribe(onSubscribed(onChange));
  return () => {
    void db.removeChannel(channel);
  };
}

/**
 * The Pet Sitter's money per request (wallet tab): the status of each of their missions and its wallet entry
 * (RLS: their own rows only).
 */
const tipFor = (t?: { net_cents: number; currency: string; status: string }): ServerMissionMoney['tip'] =>
  t && (t.status === 'paid' || t.status === 'transferred' || t.status === 'reversed')
    ? { netCents: t.net_cents, currency: t.currency as 'EUR' | 'CHF', status: t.status }
    : undefined;

export async function fetchWallet(uid: string): Promise<Record<string, ServerMissionMoney>> {
  const db = supabase!;
  const [missions, entries, tips] = await Promise.all([
    db.from('missions').select('id,request_id,status').eq('sitter_id', uid).limit(500),
    db.from('wallet_entries').select('mission_id,amount_cents,currency,status').eq('sitter_id', uid).limit(500),
    // Tips (19/12/2026): the Pet Sitter reads them once paid (RLS); always their own line.
    db.from('mission_tips').select('mission_id,net_cents,currency,status').eq('sitter_id', uid).limit(500),
  ]);
  fail(missions.error ?? entries.error ?? tips.error, 'wallet');
  const byMission = new Map(((entries.data ?? []) as { mission_id: string; amount_cents: number; currency: string; status: string }[]).map((e) => [e.mission_id, e]));
  const tipOf = new Map(((tips.data ?? []) as { mission_id: string; net_cents: number; currency: string; status: string }[]).map((t) => [t.mission_id, t]));
  const out: Record<string, ServerMissionMoney> = {};
  for (const m of (missions.data ?? []) as { id: string; request_id: string; status: ServerMissionMoney['missionStatus'] }[]) {
    const e = byMission.get(m.id);
    out[m.request_id] = {
      missionStatus: m.status,
      entry: e ? { amountCents: e.amount_cents, currency: e.currency as 'EUR' | 'CHF', status: e.status as NonNullable<ServerMissionMoney['entry']>['status'] } : undefined,
      tip: tipFor(tipOf.get(m.id)),
    };
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// Likes on pet photos (founder's request, 02/12/2026). Galleries are public to signed-in members (RLS).
// ---------------------------------------------------------------------------------------------------------------

/** Owner: who liked my pets' photos, newest first. */
export async function fetchLikeActivity(): Promise<LikeActivity[]> {
  const { data, error } = await supabase!.rpc('photo_like_activity', { p_limit: 50 });
  fail(error, 'likes');
  return ((data ?? []) as LikeRow[]).map(likeFromRow);
}

/** Likes on my Pet Sitter Pro photos and stories (the bell of their Accueil, 08/12/2026). */
export async function fetchShowcaseLikeActivity(): Promise<LikeActivity[]> {
  const { data, error } = await supabase!.rpc('showcase_like_activity', { p_limit: 50 });
  fail(error, 'likes');
  return ((data ?? []) as ShowcaseLikeRow[]).map(showcaseLikeFromRow);
}

/** Likes of these photos (count and mine). */
export async function fetchPhotoLikes(photoIds: string[]): Promise<{ photo_id: string; member_id: string; created_at: string }[]> {
  if (!photoIds.length) return [];
  const { data, error } = await supabase!.from('photo_likes').select('photo_id,member_id,created_at').in('photo_id', photoIds).limit(2000);
  fail(error, 'likes');
  return (data ?? []) as { photo_id: string; member_id: string; created_at: string }[];
}

/** Who liked one photo (names and when), for its owner's list. */
export async function fetchPhotoLikers(photoId: string): Promise<{ memberId: string; name: string; createdAt: string }[]> {
  const db = supabase!;
  const rows = await fetchPhotoLikes([photoId]);
  if (!rows.length) return [];
  const { data } = await db.from('profiles').select('id,first_name,handle').in('id', rows.map((r) => r.member_id));
  const byId = new Map(((data ?? []) as OwnerRow[]).map((p) => [p.id, p]));
  return rows
    .map((r) => {
      const p = byId.get(r.member_id);
      return { memberId: r.member_id, name: p?.handle ? `@${p.handle}` : p?.first_name ?? '', createdAt: r.created_at };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Likes of Pet Sitters Pro photos (stories and showcase, 08/12/2026). */
export async function fetchShowcaseLikes(photoIds: string[]): Promise<{ photo_id: string; member_id: string; created_at: string }[]> {
  if (!photoIds.length) return [];
  const { data, error } = await supabase!.from('showcase_likes').select('photo_id,member_id,created_at').in('photo_id', photoIds).limit(2000);
  fail(error, 'likes');
  return (data ?? []) as { photo_id: string; member_id: string; created_at: string }[];
}

/** Like or unlike a pet photo (`pet`) or a Pet Sitter Pro photo (`showcase`). */
export async function setPhotoLike(photoId: string, uid: string, liked: boolean, on: 'pet' | 'showcase' = 'pet'): Promise<void> {
  const db = supabase!;
  const table = on === 'showcase' ? 'showcase_likes' : 'photo_likes';
  const { error } = liked
    ? await db.from(table).upsert({ photo_id: photoId, member_id: uid }, { onConflict: 'photo_id,member_id', ignoreDuplicates: true })
    : await db.from(table).delete().eq('photo_id', photoId).eq('member_id', uid);
  fail(error, 'like');
}

export type PublicPet = {
  id: string;
  name: string;
  species: Species;
  breedId: string;
  bio?: string;
  ownerId: string;
  ownerHandle?: string;
  /** The live stories first (`expiresAt`), then the profile photos (07/12/2026). */
  photos: { id: string; uri: string; caption?: string; expiresAt?: string }[];
};

/** Another member's pet and its gallery (read-only), e.g. the Pet Sitter looking at the pets of a request. */
export async function fetchPublicPet(petId: string): Promise<PublicPet | undefined> {
  const db = supabase!;
  const { data: pet } = await db.from('pets').select('id,name,species,breed_id,bio,owner_id').eq('id', petId).maybeSingle();
  if (!pet) return undefined;
  const p = pet as { id: string; name: string; species: Species; breed_id: string; bio: string | null; owner_id: string };
  const [{ data: photos }, { data: owner }] = await Promise.all([
    // Expired stories are not readable (RLS); the live ones come first.
    db.from('pet_photos').select('id,storage_path,caption,created_at,kind,expires_at').eq('pet_id', petId).order('created_at', { ascending: false }).limit(60),
    db.from('profiles').select('id,first_name,handle').eq('id', p.owner_id).maybeSingle(),
  ]);
  const all = (photos ?? []) as { id: string; storage_path: string; caption: string | null; kind?: string; expires_at?: string | null }[];
  const live = (r: (typeof all)[number]) => r.kind === 'story' && !!r.expires_at && Date.parse(r.expires_at) > Date.now();
  const rows = [...all.filter(live), ...all.filter((r) => r.kind !== 'story')];
  const urls = await signedUrls('pet-photos', rows.map((r) => r.storage_path));
  return {
    id: p.id,
    name: p.name,
    species: p.species,
    breedId: p.breed_id,
    bio: p.bio ?? undefined,
    ownerId: p.owner_id,
    ownerHandle: (owner as OwnerRow | null)?.handle ?? undefined,
    photos: rows.filter((r) => urls[r.storage_path]).map((r) => ({ id: r.id, uri: urls[r.storage_path], caption: r.caption ?? undefined, ...(live(r) ? { expiresAt: r.expires_at as string } : null) })),
  };
}

/** Likes on the member's pet photos and on the Pet Sitter's stories and showcase photos. */
export function watchLikes(uid: string, onChange: () => void): () => void {
  const db = supabase!;
  const channel = db
    .channel(`likes-${uid}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'photo_likes' }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'showcase_likes' }, onChange)
    .subscribe(onSubscribed(onChange));
  return () => {
    void db.removeChannel(channel);
  };
}

// ---------------------------------------------------------------------------
// Care sheet (09/12/2026): prescriptions in `care-files`, signature by `sign_pet_care`, read by the Pet Sitter of a
// confirmed mission through `mission_care_sheets` and acknowledged by `mark_care_read`.

/** Sends a prescription picked on this device: `care-files/{owner}/{pet}/{file}.{ext}`, then its row. */
export async function uploadCareFile(uid: string, petRemoteId: string, file: CareFile): Promise<RpcResult<string>> {
  const id = globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(16)}-0000-4000-8000-000000000000`;
  const ext = file.mime === 'application/pdf' ? 'pdf' : file.mime.split('/')[1] === 'jpeg' ? 'jpg' : file.mime.split('/')[1];
  const path = `${uid}/${petRemoteId}/${id}.${ext}`;
  try {
    const { error } = await supabase!.storage.from('care-files').upload(path, await bytesOf(file.uri!), { contentType: file.mime, upsert: false });
    if (error) return { ok: false, error: 'L’ordonnance n’a pas pu être envoyée. Réessayez.' };
    const { error: rowError } = await supabase!
      .from('pet_care_files')
      .insert({ id, pet_id: petRemoteId, owner_id: uid, storage_path: path, file_name: file.name.slice(0, 120), mime: file.mime, size_bytes: file.size });
    if (rowError) {
      await supabase!.storage.from('care-files').remove([path]);
      return { ok: false, error: serverErrorMessage(rowError) };
    }
    return { ok: true, value: path };
  } catch {
    return { ok: false, error: 'L’ordonnance n’a pas pu être envoyée. Réessayez.' };
  }
}

/** Removes a prescription (row, then file). */
export async function deleteCareFile(id: string, path: string): Promise<RpcResult<null>> {
  const { error } = await supabase!.from('pet_care_files').delete().eq('id', id);
  if (error) return { ok: false, error: serverErrorMessage(error) };
  await supabase!.storage.from('care-files').remove([path]);
  return { ok: true, value: null };
}

/** The prescriptions of one of my pets on the server. */
export async function fetchCareFiles(petRemoteId: string): Promise<CareFileRow[]> {
  const { data, error } = await supabase!.from('pet_care_files').select('id,pet_id,storage_path,file_name,mime,size_bytes').eq('pet_id', petRemoteId).order('created_at');
  fail(error, 'care files');
  return (data ?? []) as CareFileRow[];
}

/** Signs the sheet as it is on the server now: the proof (copy + SHA-256) is kept there. Returns the date. */
export const signPetCareRemote = (petRemoteId: string, version: string) =>
  rpc<string>('sign_pet_care', { p_pet_id: petRemoteId, p_attestation_version: version });

/** Signed sheets of a confirmed mission's pets (both parties), with their prescriptions' signed URLs. */
export async function fetchMissionCareSheets(missionId: string): Promise<MissionCareSheet[]> {
  const { data, error } = await supabase!.rpc('mission_care_sheets', { p_mission_id: missionId });
  fail(error, 'care sheets');
  const paths = (Array.isArray(data) ? (data as { files?: { path: string }[] }[]) : []).flatMap((x) => (x.files ?? []).map((f) => f.path));
  return sheetsFromJson(data, await signedUrls('care-files', paths));
}

export const markCareReadRemote = (missionId: string) => rpc<null>('mark_care_read', { p_mission_id: missionId });

/** The Pet Sitter's confirmed missions whose sheets hold something to see, not read yet. */
export async function fetchUnreadCareMissions(): Promise<string[]> {
  const { data, error } = await supabase!.rpc('my_unread_care_missions');
  fail(error, 'care alerts');
  return (Array.isArray(data) ? data : []).map((x) => (typeof x === 'string' ? x : (x as { my_unread_care_missions: string }).my_unread_care_missions));
}

/**
 * The animals of a mission, for its contract: public profile (name, breed, weight, routine) and, from the private
 * care sheet, the identification number and special care (read by the Owner and the Pet Sitter of a confirmed
 * mission only).
 */
export async function fetchContractPets(petIds: string[]): Promise<ContractPet[]> {
  if (!petIds.length) return [];
  const db = supabase!;
  const [{ data: pets }, { data: cares }] = await Promise.all([
    db.from('pets').select('id,name,species,breed_id,weight_kg,sex,routine').in('id', petIds),
    db.from('pet_care').select('pet_id,microchip,special_care').in('pet_id', petIds),
  ]);
  const care = new Map(((cares ?? []) as { pet_id: string; microchip: string | null; special_care: string | null }[]).map((c) => [c.pet_id, c]));
  return ((pets ?? []) as { id: string; name: string; species: Species; breed_id: string; weight_kg: number | null; sex: 'male' | 'female' | null; routine: PetProfile['routine'] | null }[]).map((p) => ({
    id: p.id,
    name: p.name,
    species: p.species,
    breedId: p.breed_id,
    weightKg: p.weight_kg ?? undefined,
    sex: p.sex ?? undefined,
    routine: p.routine ?? {},
    microchip: care.get(p.id)?.microchip ?? undefined,
    specialCare: care.get(p.id)?.special_care ?? undefined,
  }));
}

export type ContractPet = Pick<PetProfile, 'id' | 'name' | 'species' | 'breedId' | 'weightKg' | 'sex' | 'routine'> & { microchip?: string; specialCare?: string };

// ---------------------------------------------------------------------------
// Pet Sitter statistics (03/12/2026): views are counted by the server, read back only as numbers.
// ---------------------------------------------------------------------------
export async function fetchSitterStats(days: StatsPeriod): Promise<SitterStats> {
  const { data, error } = await supabase!.rpc('my_sitter_stats', { p_days: days });
  if (error) throw new Error(serverErrorMessage(error));
  return statsFromJson((data ?? {}) as Record<string, unknown>);
}

export async function recordSitterViews(kind: 'impression' | 'profile_view', sitterIds: string[]): Promise<void> {
  if (!sitterIds.length) return;
  await supabase!.rpc('record_sitter_views', { p_kind: kind, p_sitter_ids: sitterIds.slice(0, 60) });
}

// ---------------------------------------------------------------------------
// « Mes clients » (4PetsGo Pro, 03/12/2026): private notes about clients and invitations to book again.
// ---------------------------------------------------------------------------
export async function fetchClientNotes(): Promise<Record<string, string>> {
  const { data, error } = await supabase!.from('sitter_client_notes').select('owner_id,note').limit(1000);
  fail(error, 'client notes');
  return Object.fromEntries(((data ?? []) as { owner_id: string; note: string }[]).map((r) => [r.owner_id, r.note]));
}

export async function saveClientNote(uid: string, ownerId: string, note: string): Promise<void> {
  const db = supabase!;
  const clean = cleanText(note, { multiline: true }).slice(0, 1000);
  const { error } = clean
    ? await db.from('sitter_client_notes').upsert({ sitter_id: uid, owner_id: ownerId, note: clean })
    : await db.from('sitter_client_notes').delete().eq('sitter_id', uid).eq('owner_id', ownerId);
  if (error) throw new Error(serverErrorMessage(error));
}

/** Pet Sitter: when each client was last invited (last 30 days only matter). */
export async function fetchSentInvites(uid: string): Promise<Record<string, string>> {
  const { data, error } = await supabase!.from('client_invites').select('owner_id,created_at').eq('sitter_id', uid).order('created_at', { ascending: false }).limit(500);
  fail(error, 'client invites');
  const out: Record<string, string> = {};
  for (const r of (data ?? []) as { owner_id: string; created_at: string }[]) out[r.owner_id] ??= r.created_at;
  return out;
}

export async function inviteClientRemote(ownerId: string): Promise<string> {
  const { data, error } = await supabase!.rpc('invite_client', { p_owner: ownerId });
  if (error) throw new Error(serverErrorMessage(error));
  return String(data);
}

export type ClientInvite = { id: string; sitterId: string; handle: string; createdAt: string };
/** Owner: invitations to book again received in the last 30 days. */
export async function fetchMyInvites(): Promise<ClientInvite[]> {
  const { data, error } = await supabase!.rpc('my_client_invites');
  fail(error, 'my invites');
  return ((data ?? []) as { id: string; sitter_id: string; handle: string; created_at: string }[]).map((r) => ({ id: r.id, sitterId: r.sitter_id, handle: r.handle, createdAt: r.created_at }));
}

// ---------------------------------------------------------------------------
// « Ma vitrine » (4PetsGo Pro, 03/12/2026): the gallery of a Pet Sitter (12 photos, seen while Pro).
// ---------------------------------------------------------------------------
export type ShowcasePhoto = { id: string; uri: string; caption?: string; path?: string; kind?: 'showcase' | 'story'; expiresAt?: string; createdAt?: string };

/** The gallery (12) and, since 08/12/2026, the live stories (10) of a Pet Sitter Pro: the RLS hides expired stories. */
export async function fetchShowcase(sitterId: string): Promise<ShowcasePhoto[]> {
  const db = supabase!;
  const { data, error } = await db.from('sitter_showcase_photos').select('id,storage_path,thumb_path,caption,kind,expires_at,created_at').eq('sitter_id', sitterId).order('created_at').limit(40);
  fail(error, 'showcase');
  const rows = ((data ?? []) as { id: string; storage_path: string; thumb_path: string | null; caption: string | null; kind: 'showcase' | 'story' | null; expires_at: string | null; created_at: string }[])
    .filter((r) => r.kind !== 'story' || (r.expires_at && Date.parse(r.expires_at) > Date.now()));
  const urls = await signedUrls('showcase', rows.map((r) => (r.kind === 'story' && r.thumb_path) || r.storage_path));
  return rows
    .map((r) => ({ r, uri: urls[(r.kind === 'story' && r.thumb_path) || r.storage_path] }))
    .filter((x) => x.uri)
    .map(({ r, uri }) => ({ id: r.id, uri, caption: r.caption ?? undefined, path: r.storage_path, kind: r.kind ?? 'showcase', expiresAt: r.expires_at ?? undefined, createdAt: r.created_at }));
}

export async function addShowcasePhoto(uid: string, uri: string, caption?: string, kind: 'showcase' | 'story' = 'showcase'): Promise<ShowcasePhoto> {
  const db = supabase!;
  const id = globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  const path = `${uid}/${id}.jpg`;
  const up = await db.storage.from('showcase').upload(path, await photoBytes(uri), { contentType: 'image/jpeg', upsert: false });
  if (up.error) throw new Error('La photo n’a pas pu être envoyée. Réessayez.');
  // A light thumbnail for the feed (07/12/2026); the gallery still works without it.
  const thumb = thumbPathOf(path);
  const th = await db.storage.from('showcase').upload(thumb, await thumbBytes(uri), { contentType: 'image/jpeg', upsert: false });
  const clean = caption ? cleanText(caption).slice(0, 140) : null;
  const { data, error } = await db.from('sitter_showcase_photos').insert({ sitter_id: uid, storage_path: path, caption: clean || null, kind, ...(th.error ? null : { thumb_path: thumb }) }).select('id,expires_at,created_at').single();
  if (error) {
    await db.storage.from('showcase').remove([path, thumb]).catch(() => undefined);
    throw new Error(serverErrorMessage(error));
  }
  const row = data as { id: string; expires_at: string | null; created_at: string };
  return { id: row.id, uri, caption: clean || undefined, path, kind, expiresAt: row.expires_at ?? undefined, createdAt: row.created_at };
}

/** Deletes one of my showcase photos or stories (by id: the files come back with the deleted row). */
export async function deleteShowcasePhoto(id: string): Promise<void> {
  const db = supabase!;
  const { data, error } = await db.from('sitter_showcase_photos').delete().eq('id', id).select('storage_path');
  if (error) throw new Error(serverErrorMessage(error));
  const paths = ((data ?? []) as { storage_path: string }[]).flatMap((r) => [r.storage_path, thumbPathOf(r.storage_path)]);
  if (paths.length) await db.storage.from('showcase').remove(paths).catch(() => undefined);
}

// Comments on the stories of the Pet Sitters Pro (founder's requests of 08/12/2026): public, Pet Sitters and Owner
// Club members only, never an e-mail or a phone number (the server checks: `story_comments`).
export type StoryComment = { id: string; authorId: string; handle?: string; avatarUri?: string; body: string; createdAt: string };

export async function fetchStoryComments(photoId: string): Promise<StoryComment[]> {
  const { data, error } = await supabase!.from('story_comments').select('id,author_id,body,created_at,profiles(handle,avatar_path)').eq('photo_id', photoId).order('created_at').limit(200);
  fail(error, 'story comments');
  const rows = (data ?? []) as unknown as { id: string; author_id: string; body: string; created_at: string; profiles: { handle: string | null; avatar_path: string | null } | null }[];
  const avatars = await signedUrls('avatars', rows.map((r) => r.profiles?.avatar_path).filter((x): x is string => !!x));
  return rows.map((r) => ({ id: r.id, authorId: r.author_id, handle: r.profiles?.handle ?? undefined, avatarUri: r.profiles?.avatar_path ? avatars[r.profiles.avatar_path] : undefined, body: r.body, createdAt: r.created_at }));
}

/** Comment counts of several stories (one read). */
export async function fetchStoryCommentCounts(photoIds: string[]): Promise<Record<string, number>> {
  if (!photoIds.length) return {};
  const { data, error } = await supabase!.from('story_comments').select('photo_id').in('photo_id', photoIds).limit(2000);
  fail(error, 'story comment counts');
  const out: Record<string, number> = {};
  for (const r of (data ?? []) as { photo_id: string }[]) out[r.photo_id] = (out[r.photo_id] ?? 0) + 1;
  return out;
}

export async function addStoryComment(uid: string, photoId: string, body: string): Promise<StoryComment> {
  const { data, error } = await supabase!.from('story_comments').insert({ photo_id: photoId, author_id: uid, body: cleanText(body).slice(0, 500) }).select('id,author_id,body,created_at').single();
  if (error) throw new Error(serverErrorMessage(error));
  const r = data as { id: string; author_id: string; body: string; created_at: string };
  return { id: r.id, authorId: r.author_id, body: r.body, createdAt: r.created_at };
}

export async function deleteStoryComment(id: string): Promise<void> {
  const { error } = await supabase!.from('story_comments').delete().eq('id', id);
  if (error) throw new Error(serverErrorMessage(error));
}

// ---------------------------------------------------------------------------------------------------------------
// Owners by username, for Pet Sitters (founder's request of 04/12/2026): only what members already see of each
// other (username, photo, the pets' public profiles), never an address or a contact.

export type OwnerHit = { id: string; handle: string; avatarUrl?: string; pets: number };

/** Owners whose username starts with (or contains) the typed text; 8 at most. */
export async function searchOwnersByHandle(query: string): Promise<OwnerHit[]> {
  const q = query.replace(/^@/, '').trim().replace(/[%_\\]/g, '');
  if (!supabase || q.length < 2) return [];
  const db = supabase;
  const { data } = await db
    .from('profiles')
    .select('id,handle,avatar_path')
    .eq('role', 'owner')
    .is('deleted_at', null)
    .ilike('handle', `%${q}%`)
    .order('handle')
    .limit(8);
  const rows = (data ?? []) as { id: string; handle: string; avatar_path: string | null }[];
  if (!rows.length) return [];
  const [avatars, pets] = await Promise.all([
    signedUrls('avatars', rows.map((r) => r.avatar_path).filter((x): x is string => !!x)),
    db.from('pets').select('owner_id').in('owner_id', rows.map((r) => r.id)),
  ]);
  const count = new Map<string, number>();
  for (const p of (pets.data ?? []) as { owner_id: string }[]) count.set(p.owner_id, (count.get(p.owner_id) ?? 0) + 1);
  const lower = q.toLowerCase();
  return rows
    .map((r) => ({ id: r.id, handle: r.handle, avatarUrl: r.avatar_path ? avatars[r.avatar_path] : undefined, pets: count.get(r.id) ?? 0 }))
    .sort((a, b) => Number(b.handle.toLowerCase().startsWith(lower)) - Number(a.handle.toLowerCase().startsWith(lower)));
}

export type PublicOwner = { id: string; handle: string; avatarUrl?: string; pets: { id: string; name: string; species: Species; breedId: string; photoUri?: string }[] };

/** An Owner's public page: username, photo and pets (their public profiles open from there). */
export async function fetchPublicOwner(ownerId: string): Promise<PublicOwner | undefined> {
  if (!supabase) return undefined;
  const db = supabase;
  const { data: p, error } = await db.from('profiles').select('id,handle,avatar_path,role,deleted_at').eq('id', ownerId).maybeSingle();
  // A network or server error is not « not found »: the page offers « Réessayer ».
  if (error) throw new Error(error.message);
  const prof = p as { id: string; handle: string; avatar_path: string | null; role: string; deleted_at: string | null } | null;
  if (!prof || prof.deleted_at || prof.role !== 'owner') return undefined;
  const { data: petRows } = await db.from('pets').select('id,name,species,breed_id,main_photo_id').eq('owner_id', ownerId).order('created_at');
  const pets = (petRows ?? []) as { id: string; name: string; species: Species; breed_id: string; main_photo_id: string | null }[];
  const photoIds = pets.map((x) => x.main_photo_id).filter((x): x is string => !!x);
  const { data: photos } = photoIds.length ? await db.from('pet_photos').select('id,storage_path').in('id', photoIds) : { data: [] };
  const paths = ((photos ?? []) as { id: string; storage_path: string }[]);
  const urls = await signedUrls('pet-photos', paths.map((x) => x.storage_path));
  const avatar = prof.avatar_path ? (await signedUrls('avatars', [prof.avatar_path]))[prof.avatar_path] : undefined;
  return {
    id: prof.id,
    handle: prof.handle,
    avatarUrl: avatar,
    pets: pets.map((x) => {
      const ph = paths.find((y) => y.id === x.main_photo_id);
      return { id: x.id, name: x.name, species: x.species, breedId: x.breed_id, photoUri: ph ? urls[ph.storage_path] : undefined };
    }),
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Pet Sitters follow pets (founder's request of 07/12/2026): a home feed of the new photos of the pets they follow.
// Galleries are public to signed-in members; follows are read by their owner only (RLS), counts by RPC.

/** A pet of the feed, or (`sitter`) a Pet Sitter Pro whose showcase photos reach the Owners near them (07/12/2026). */
export type FeedPet = { id: string; name: string; species: Species; ownerId: string; ownerHandle?: string; avatarUri?: string; lastPhotoAt?: string; sitter?: boolean; club?: boolean };
/** `uri`: the light thumbnail when there is one; `fullUri`: the whole photo, loaded only when opened (07/12/2026). */
export type FeedPost = { photoId: string; petId: string; uri: string; fullUri?: string; caption?: string; createdAt: string; photoKind?: 'story' | 'profile' | 'showcase'; expiresAt?: string };

export async function fetchFollowedPetIds(uid: string): Promise<string[]> {
  const { data, error } = await supabase!.from('pet_follows').select('pet_id').eq('follower_id', uid).order('created_at', { ascending: false }).limit(500);
  fail(error, 'follows');
  return ((data ?? []) as { pet_id: string }[]).map((r) => r.pet_id);
}

export async function setPetFollow(petId: string, uid: string, follow: boolean): Promise<void> {
  const db = supabase!;
  const { error } = follow
    ? await db.from('pet_follows').upsert({ follower_id: uid, pet_id: petId }, { onConflict: 'follower_id,pet_id', ignoreDuplicates: true })
    : await db.from('pet_follows').delete().eq('follower_id', uid).eq('pet_id', petId);
  if (error) throw new Error(serverErrorMessage(error));
}

/** Pets (name, owner, profile photo) and their newest photos, newest first. */
export async function fetchFeed(petIds: string[], limit = 30): Promise<{ pets: FeedPet[]; posts: FeedPost[] }> {
  if (!petIds.length) return { pets: [], posts: [] };
  const db = supabase!;
  const [{ data: petRows }, { data: photoRows }] = await Promise.all([
    db.from('pets').select('id,name,species,owner_id,main_photo_id').in('id', petIds),
    db.from('pet_photos').select('id,pet_id,storage_path,caption,created_at').in('pet_id', petIds).order('created_at', { ascending: false }).limit(limit),
  ]);
  const pets = (petRows ?? []) as { id: string; name: string; species: Species; owner_id: string; main_photo_id: string | null }[];
  const photos = (photoRows ?? []) as { id: string; pet_id: string; storage_path: string; caption: string | null; created_at: string }[];
  const mainIds = pets.map((p) => p.main_photo_id).filter((x): x is string => !!x && !photos.some((ph) => ph.id === x));
  const [{ data: mains }, { data: owners }] = await Promise.all([
    mainIds.length ? db.from('pet_photos').select('id,storage_path').in('id', mainIds) : Promise.resolve({ data: [] }),
    db.from('profiles').select('id,handle').in('id', [...new Set(pets.map((p) => p.owner_id))]),
  ]);
  const pathById = new Map<string, string>([...photos.map((p) => [p.id, p.storage_path] as [string, string]), ...((mains ?? []) as { id: string; storage_path: string }[]).map((m) => [m.id, m.storage_path] as [string, string])]);
  const urls = await signedUrls('pet-photos', [...new Set(pathById.values())]);
  const handle = new Map(((owners ?? []) as { id: string; handle: string }[]).map((o) => [o.id, o.handle]));
  const last = new Map<string, string>();
  for (const ph of photos) if (!last.has(ph.pet_id)) last.set(ph.pet_id, ph.created_at);
  return {
    pets: pets.map((p) => {
      const path = p.main_photo_id ? pathById.get(p.main_photo_id) : undefined;
      const first = photos.find((ph) => ph.pet_id === p.id);
      return {
        id: p.id, name: p.name, species: p.species, ownerId: p.owner_id, ownerHandle: handle.get(p.owner_id),
        avatarUri: (path && urls[path]) || (first ? urls[first.storage_path] : undefined), lastPhotoAt: last.get(p.id),
      };
    }),
    posts: photos.filter((ph) => urls[ph.storage_path]).map((ph) => ({ photoId: ph.id, petId: ph.pet_id, uri: urls[ph.storage_path], caption: ph.caption ?? undefined, createdAt: ph.created_at })),
  };
}

/**
 * The feed (founder's decisions of 07/12/2026 and 08/12/2026): the live stories and the new showcase photos (24 h) of
 * the Pet Sitters Pro within 30 km of this member, and their own, newest first (`before`: next page).
 */
export async function fetchNearbyFeed(before?: string, limit = 30): Promise<{ pets: FeedPet[]; posts: FeedPost[]; followed: string[] }> {
  const db = supabase!;
  const { data, error } = await db.rpc('nearby_feed', { p_limit: limit, p_before: before ?? null });
  fail(error, 'feed');
  type Row = { photo_id: string; pet_id: string | null; owner_id: string; storage_path: string; caption: string | null; created_at: string; pet_name: string; species: Species | null; owner_handle: string | null; main_photo_path: string | null; followed: boolean; kind?: 'pet' | 'sitter'; avatar_path?: string | null; thumb_path?: string | null; photo_kind?: 'story' | 'profile' | 'showcase'; expires_at?: string | null; owner_club?: boolean };
  const rows = (data ?? []) as Row[];
  const isSitter = (r: Row) => r.kind === 'sitter';
  // A Pet Sitter Pro's showcase photo lives in `showcase`, their photo in `avatars`; a pet's photos in `pet-photos`.
  const [petUrls, showUrls, avatarUrls] = await Promise.all([
    signedUrls('pet-photos', [...new Set(rows.filter((r) => !isSitter(r)).flatMap((r) => [r.storage_path, r.thumb_path ?? '', r.main_photo_path ?? '']).filter(Boolean))]),
    signedUrls('showcase', [...new Set(rows.filter(isSitter).flatMap((r) => [r.storage_path, r.thumb_path ?? '']).filter(Boolean))]),
    signedUrls('avatars', [...new Set(rows.filter(isSitter).map((r) => r.avatar_path ?? '').filter(Boolean))]),
  ]);
  const full = (r: Row) => (isSitter(r) ? showUrls : petUrls)[r.storage_path];
  const uri = (r: Row) => (r.thumb_path && (isSitter(r) ? showUrls : petUrls)[r.thumb_path]) || full(r);
  const keyOf = (r: Row) => (isSitter(r) ? `sitter:${r.owner_id}` : (r.pet_id ?? ''));
  const pets = new Map<string, FeedPet>();
  for (const r of rows) {
    const key = keyOf(r);
    if (pets.has(key)) continue;
    pets.set(key, isSitter(r)
      ? { id: key, name: r.pet_name, species: 'dog', ownerId: r.owner_id, ownerHandle: r.owner_handle ?? undefined, avatarUri: (r.avatar_path && avatarUrls[r.avatar_path]) || undefined, lastPhotoAt: r.created_at, sitter: true }
      : { id: key, name: r.pet_name, species: r.species ?? 'dog', ownerId: r.owner_id, ownerHandle: r.owner_handle ?? undefined, avatarUri: (r.main_photo_path && petUrls[r.main_photo_path]) || uri(r), lastPhotoAt: r.created_at, club: !!r.owner_club });
  }
  return {
    pets: [...pets.values()],
    posts: rows.filter((r) => uri(r)).map((r) => ({ photoId: r.photo_id, petId: keyOf(r), uri: uri(r), fullUri: full(r), caption: r.caption ?? undefined, createdAt: r.created_at, photoKind: r.photo_kind, expiresAt: r.expires_at ?? undefined })),
    followed: [...new Set(rows.filter((r) => r.followed && r.pet_id).map((r) => r.pet_id as string))],
  };
}

export type FollowSuggestion = { petId: string; name: string; species: Species; breedId: string; ownerId: string; ownerHandle?: string; cityId: string; reason: 'client' | 'request' | 'city' | 'country'; photoUri?: string };

/** Pets to follow (clients, requests, same city, same country), each with its newest photo. */
export async function fetchFollowSuggestions(limit = 12): Promise<FollowSuggestion[]> {
  const db = supabase!;
  const { data, error } = await db.rpc('pet_follow_suggestions', { p_limit: limit });
  fail(error, 'suggestions');
  const rows = (data ?? []) as { pet_id: string; name: string; species: Species; breed_id: string; owner_id: string; owner_handle: string | null; city_id: string; reason: FollowSuggestion['reason'] }[];
  if (!rows.length) return [];
  const { data: photos } = await db.from('pet_photos').select('pet_id,storage_path,created_at').in('pet_id', rows.map((r) => r.pet_id)).order('created_at', { ascending: false }).limit(200);
  const newest = new Map<string, string>();
  for (const p of (photos ?? []) as { pet_id: string; storage_path: string }[]) if (!newest.has(p.pet_id)) newest.set(p.pet_id, p.storage_path);
  const urls = await signedUrls('pet-photos', [...newest.values()]);
  return rows.map((r) => {
    const path = newest.get(r.pet_id);
    return { petId: r.pet_id, name: r.name, species: r.species, breedId: r.breed_id, ownerId: r.owner_id, ownerHandle: r.owner_handle ?? undefined, cityId: r.city_id, reason: r.reason, photoUri: path ? urls[path] : undefined };
  });
}

/** Numbers of a pet's public page (photos, followers, likes), never who. */
export async function fetchPetCounts(petId: string): Promise<{ photos: number; followers: number; likes: number }> {
  const { data, error } = await supabase!.rpc('pet_public_counts', { p_pet: petId });
  fail(error, 'counts');
  const r = ((data ?? []) as { photos: number; followers: number; likes: number }[])[0];
  return r ?? { photos: 0, followers: 0, likes: 0 };
}

/** The other party's address for a confirmed or ongoing mission (public.mission_address; never before). */
export async function fetchMissionAddress(missionId: string): Promise<MemberAddress | undefined> {
  const { data, error } = await supabase!.rpc('mission_address', { p_mission_id: missionId });
  fail(error, 'mission address');
  return addressFromRow(((data ?? []) as AddressRow[])[0]);
}

/** The Pet Sitter's Paw Points history (RLS: their own lines), for « Avantages de chaque niveau » (B9). */
export async function fetchPawLedger(uid: string): Promise<{ reason: string; points: number }[]> {
  const { data, error } = await supabase!.from('paw_points_ledger').select('reason,points').eq('sitter_id', uid).limit(5000);
  fail(error, 'paw ledger');
  return (data ?? []) as { reason: string; points: number }[];
}

/** The Owner likes a First Night Update (no walk) or a Walk Update: +2 Paw Points for the Pet Sitter, once (B9). */
export async function likeMissionReport(missionId: string, walkIndex?: number): Promise<void> {
  const { error } = await supabase!.rpc('like_mission_report', { p_mission_id: missionId, ...(walkIndex ? { p_walk_index: walkIndex } : {}) });
  fail(error, 'like report');
}

/** During a confirmed or running mission: the other party's phone (personal details) and the mission's currency (B7). */
export async function fetchMissionEmergencyInfo(missionId: string): Promise<{ otherPhone?: string; currency?: string }> {
  const { data, error } = await supabase!.rpc('mission_emergency_info', { p_mission_id: missionId });
  fail(error, 'emergency info');
  const d = (data ?? {}) as { other_phone?: string | null; currency?: string | null };
  return { otherPhone: d.other_phone ?? undefined, currency: d.currency ?? undefined };
}

/** Writes an emergency action in the mission chat, for both parties (B7). */
export const logEmergencyRemote = (missionId: string, action: string) => rpc<null>('log_emergency', { p_mission_id: missionId, p_action: action });

// Professional documents (legal review, block B2, 31/12/2026): `pro-documents/{uid}/{id}.{ext}`, then the row; the
// server keeps them private (the Pet Sitter and the admin only) and decides validation, replacement and purge.
type ProDocumentRow = { id: string; kind: 'insurance' | 'qualification'; file_name: string; expires_on: string; status: 'pending' | 'validated' | 'refused'; refusal_reason: string | null; replaced_at: string | null; created_at: string };

/** My documents still shown (not replaced, not dropped). */
export async function fetchMyDocuments(): Promise<RpcResult<import('@/features/documents/documents').ProDocument[]>> {
  const { data, error } = await supabase!
    .from('sitter_documents')
    .select('id,kind,file_name,expires_on,status,refusal_reason,replaced_at,created_at')
    .eq('purge_now', false)
    .order('created_at', { ascending: false });
  if (error) return { ok: false, error: serverErrorMessage(error) };
  return {
    ok: true,
    value: ((data ?? []) as ProDocumentRow[]).map((r) => ({
      id: r.id,
      kind: r.kind,
      fileName: r.file_name,
      expiresOn: r.expires_on,
      status: r.status,
      ...(r.refusal_reason ? { refusalReason: r.refusal_reason } : {}),
      replaced: !!r.replaced_at,
      createdAt: r.created_at,
    })),
  };
}

/** Sends a document picked on this device, then its row (waiting for review). */
export async function uploadProDocument(
  uid: string,
  kind: 'insurance' | 'qualification',
  file: CareFile,
  expiresOn: string,
): Promise<RpcResult<null>> {
  const id = globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(16)}-0000-4000-8000-000000000000`;
  const ext = file.mime === 'application/pdf' ? 'pdf' : file.mime.split('/')[1] === 'jpeg' ? 'jpg' : file.mime.split('/')[1];
  const path = `${uid}/${id}.${ext}`;
  try {
    const { error } = await supabase!.storage.from('pro-documents').upload(path, await bytesOf(file.uri!), { contentType: file.mime, upsert: false });
    if (error) return { ok: false, error: 'Le justificatif n’a pas pu être envoyé. Réessayez.' };
    const { error: rowError } = await supabase!.from('sitter_documents').insert({
      id,
      sitter_id: uid,
      kind,
      storage_path: path,
      file_name: file.name.slice(0, 200),
      mime: file.mime,
      size_bytes: file.size,
      expires_on: expiresOn,
    });
    if (rowError) {
      await supabase!.storage.from('pro-documents').remove([path]);
      return { ok: false, error: serverErrorMessage(rowError) };
    }
    return { ok: true, value: null };
  } catch {
    return { ok: false, error: 'Le justificatif n’a pas pu être envoyé. Réessayez.' };
  }
}

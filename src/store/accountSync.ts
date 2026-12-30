/**
 * Keeps the signed-in member's account on Supabase in step with this device (phase 2, block 1):
 * - at sign-in, an account already on the server replaces this device's data (new phone, web browser…);
 *   otherwise what was created on this device (sign-up, first pet) is sent;
 * - then every change to the profile, the pets or their photos is sent a moment later (only the changed rows,
 *   see features/sync/plan.ts);
 * - registered Pet Sitters are loaded for the search.
 * Without a Supabase project (demo, E2E) nothing here runs.
 */
import type { SitterProfile } from '@/domain/types';
import { addressFromRow } from '@/features/address/memberAddress';
import { ownerFromRow, savedOwnerLocation, petFromRows, photoFromRow, sitterFromRows } from '@/features/sync/rows';
import { signupLanding } from '@/features/account/signupLanding';
import { dropForeignData, localDataBelongsTo, profileOnServer, savedIdentity, tabAction } from '@/features/sync/foreign';
import { planSync, settledHashes } from '@/features/sync/plan';
import { currentLanguage } from '@/i18n';
import { loadedDays } from '@/features/sitters/capacity';
import { usesHandoverCodes } from '@/features/booking/missionFlow';
import { clearPendingSignup, currentUser, fetchAccount, fetchClientNotes, fetchClubUntil, fetchMyInvites, fetchSentInvites, fetchLikeActivity, fetchShowcaseLikeActivity, fetchMissionChats, fetchRequests, fetchWallet, fetchSitters, refreshPhotoUrls, runOp, watchLikes, watchMissions, watchRequests, type MissionChatContext, type RemoteAccount } from '@/lib/remote';
import { AppState, Platform } from 'react-native';
import { adminStatus, touchActivity } from '@/lib/admin';
import { isSupabaseConfigured, onAccountGone, savePendingSignup, signingOutHere, supabase } from '@/lib/supabase';
import { endedElsewhere, type SessionEnd } from '@/features/account/accountGone';
import { router } from 'expo-router';
import { dropDrafts, useDraftStore } from './drafts';
import { pendingFromMetadata, type PendingSignup } from '@/features/account/pendingSignup';
import { isThemePref } from '@/features/theme/themePref';

import { useSyncStatus } from './syncStatus';
import { STORE_KEY, useAppStore } from './useAppStore';

const newUuid = (): string => {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (c?.randomUUID) return c.randomUUID();
  const h = Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16));
  h[12] = '4';
  h[16] = '89ab'[Math.floor(Math.random() * 4)];
  const s = h.join('');
  return `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20)}`;
};

// One sync at a time, in order.
let queue: Promise<void> = Promise.resolve();
/** Role of a sign-up rebuilt from the copy kept in the account by the last sync (another browser), read once. */
let restoredSignup: 'owner' | 'sitter' | undefined;

/** The next step of a sign-up finished in another browser (the first animal of a new Owner), once. */
export function takeSignupNext(): string | undefined {
  const role = restoredSignup;
  restoredSignup = undefined;
  return signupLanding(role, useAppStore.getState().pets.length);
}
const enqueue = (task: () => Promise<void>) => {
  queue = queue.then(task).catch((e) => {
    if (__DEV__) console.warn('[sync]', e);
  });
  return queue;
};

function syncInput(uid: string) {
  const s = useAppStore.getState();
  return {
    uid,
    role: s.role,
    owner: s.owner,
    mySitter: s.mySitter,
    personal: s.personal,
    address: s.myAddress,
    pets: s.pets,
    photos: s.photos,
    hashes: s.sync?.uid === uid ? s.sync.hashes : {},
    remoteIds: s.sync?.remoteIds ?? {},
    language: currentLanguage(),
    theme: s.theme,
  };
}

/** Sends what changed on this device, a few passes (profile → pets → photos → main photo). */
async function push(uid: string): Promise<void> {
  for (let pass = 0; pass < 5; pass++) {
    const plan = planSync(syncInput(uid), newUuid);
    const st = useAppStore.getState();
    st.setSync({ uid, hashes: st.sync?.uid === uid ? st.sync.hashes : {}, remoteIds: plan.remoteIds });
    if (!plan.ops.length) return;
    for (const op of plan.ops) {
      // A profile photo that cannot be copied (e.g. the Google photo blocked by the browser) never blocks the rest.
      const result = op.kind === 'avatar' ? await runOp(op).catch(() => undefined) : await runOp(op);
      const cur = useAppStore.getState();
      const hashes = { ...(cur.sync?.hashes ?? {}) };
      if (op.kind === 'deletePet' || op.kind === 'deletePhoto') {
        delete hashes[op.key];
        if (op.kind === 'deletePet') delete hashes[op.key.replace(/^pet:/, 'care:')];
      } else hashes[op.key] = op.hash;
      cur.setSync({ uid, hashes, remoteIds: cur.sync?.remoteIds ?? plan.remoteIds });
      // Once the profile is on the server, this device names the member by their account id (requests, threads and
      // missions on the server use it).
      if (op.kind === 'profile') {
        const { owner, mySitter } = useAppStore.getState();
        if (owner && owner.id !== uid) useAppStore.setState({ owner: { ...owner, id: uid } });
        if (mySitter && mySitter.id !== uid) useAppStore.setState({ mySitter: { ...mySitter, id: uid } });
      }
      // The server may have given another username (the one chosen was taken meanwhile).
      if (result && result.handle) {
        const { owner, mySitter } = useAppStore.getState();
        if (owner && owner.handle !== result.handle) useAppStore.setState({ owner: { ...owner, handle: result.handle } });
        if (mySitter && mySitter.handle !== result.handle) useAppStore.setState({ mySitter: { ...mySitter, handle: result.handle } });
      }
    }
  }
}

/** The business number: the server's when it has checked one, else the one typed at sign-up on this device. */
function withBusiness(base: SitterProfile, b: RemoteAccount['business'], local: SitterProfile | undefined, tax?: RemoteAccount['tax']): SitterProfile {
  // DAC7 tax number: only its country and ending stay on the device.
  const sitter = tax ? { ...base, taxInfo: { country: tax.country, ending: tax.tin.slice(-3) } } : base;
  if (b) {
    return {
      ...sitter,
      business: { country: b.country, number: b.number },
      businessCheck: { number: b.number, verified: b.verified, failure: b.failure as NonNullable<SitterProfile['businessCheck']>['failure'], name: b.name },
    };
  }
  return sitter.sitterStatus === 'professional' && local?.business ? { ...sitter, business: local.business } : sitter;
}

function loadRemote(uid: string, email: string | undefined, a: RemoteAccount) {
  const role = a.profile.role;
  const pets = a.pets.map((p) => petFromRows(p, a.care.find((c) => c.pet_id === p.id), a.careFiles.filter((f) => f.pet_id === p.id)));
  const photos = a.photos.map((p) => photoFromRow(p, p.url));
  const s = useAppStore.getState();
  const sameOwner = s.owner?.id === uid;
  const account = {
    role,
    owner: role === 'owner' ? ownerFromRow(a.profile, sameOwner ? s.owner : undefined, a.avatarUrl, savedOwnerLocation(a.area, a.address)) : undefined,
    mySitter: role === 'sitter' && a.sitter ? withBusiness(sitterFromRows(a.profile, a.sitter, a.services, a.avatarUrl), a.business, s.mySitter, a.tax) : undefined,
    personal: a.personal ? { lastName: a.personal.last_name, birthDate: a.personal.birth_date ?? '', phone: a.personal.phone ?? '', civility: a.personal.civility ?? undefined, email: email ?? '' } : undefined,
    myAddress: addressFromRow(a.address),
    // The account's day / night choice follows the member to every device (a never-chosen one keeps this device's).
    ...(isThemePref(a.profile.theme) ? { theme: a.profile.theme } : {}),
    pets,
    photos,
  };
  const hashes = settledHashes({ uid, ...account, address: account.myAddress, hashes: {}, remoteIds: {} }, newUuid);
  useAppStore.getState().loadAccount({ ...account, sync: { uid, hashes, remoteIds: {} } });
}

async function loadSitters(uid: string) {
  // The Owner Club of this member (written by the server only) is read alongside, not after.
  const [{ sitters: rows, loads }, clubUntil] = await Promise.all([fetchSitters(uid), useAppStore.getState().owner ? fetchClubUntil(uid) : Promise.resolve(null)]);
  const others = rows.filter((r) => r.profile.id !== uid);
  // 4PetsGo Pro of this member (written by the server only): read with the others.
  const mine = rows.find((r) => r.profile.id === uid);
  const { mySitter } = useAppStore.getState();
  const proUntil = mine?.sitter.pro_until ?? undefined;
  if (mine && mySitter && mySitter.proUntil !== proUntil) useAppStore.setState({ mySitter: { ...mySitter, proUntil } });
  const { owner } = useAppStore.getState();
  if (owner && clubUntil !== null && (owner.clubUntil ?? '') !== clubUntil) useAppStore.setState({ owner: { ...owner, clubUntil: clubUntil || undefined } });
  // What each coming day holds for every sitter and this member (stays, visits, walks: agenda Pro capacity); the
  // mission days follow from it.
  const booked = Object.fromEntries(Object.entries(loads).map(([id, days]) => [id, loadedDays(days)]));
  useAppStore.getState().setRemoteSitters(others.map((r) => sitterFromRows(r.profile, r.sitter, r.services, r.avatarUrl)), booked, loads);
}

/** Fresh sitters and mission days (search, sitter profile, agenda), when the app is signed in. */
export function refreshSitters(): Promise<void> {
  const uid = useAppStore.getState().sync?.uid;
  if (!isSupabaseConfigured || !uid) return Promise.resolve();
  return enqueue(() => loadSitters(uid));
}

/**
 * The account itself: who is signed in, their profile loaded or sent. Returns the account id (none: signed out)
 * and whether this device's changes still have to be sent (`pushLater`, with the lists).
 */
async function settleAccount(): Promise<{ uid: string; pushLater: boolean } | undefined> {
  const user = await currentUser();
  if (!user) return undefined;
  let restored = false;
  const s = useAppStore.getState();
  if (!profileOnServer(s, user.id)) {
    // The server decides first: an account that already has a profile is loaded from there.
    const remote = await accountFor(user.id);
    if (remote) {
      loadRemote(user.id, user.email, remote);
      // The profile is on the server: what this device still has to send (language, theme) goes with the lists,
      // without holding the screen.
      adoptAccountId(user.id);
      // The sign-up copy kept in the account is no longer needed once the profile is on the server.
      if (pendingFromMetadata(user.metadata)) void clearPendingSignup();
      return { uid: user.id, pushLater: true };
    }
    else if (localDataBelongsTo(s, user.id, user.email)) {
      // The profile made for this account (e-mail sign-up, or forms filled after Google / Apple) goes to it,
      // minus anything synced to another account.
      const same = s.sync?.uid === user.id;
      const local = dropForeignData(s, user.id);
      if (local.foreign) {
        useAppStore.setState({ pets: local.pets, photos: local.photos, requests: [], chats: {}, wallet: undefined, likeActivity: undefined, likesSeenAt: undefined, clientNotes: undefined, clientInvitedAt: undefined, ownerInvites: undefined, myShowcase: undefined });
      }
      useAppStore.getState().setSync({ uid: user.id, hashes: same ? s.sync!.hashes : {}, remoteIds: local.foreign ? {} : (s.sync?.remoteIds ?? {}) });
      useAppStore.setState({ profileFor: useAppStore.getState().role ? user.id : undefined });
    } else {
      // A new account (Google, Apple, or an e-mail account with no profile yet): it starts from zero. Whatever the
      // device kept (an earlier, possibly deleted account, or what an old tab wrote back) is never sent to it.
      useAppStore.getState().forgetAccount();
      useAppStore.getState().setSync({ uid: user.id, hashes: {}, remoteIds: {} });
      // Except the sign-up form, which travels with the account itself (confirmed and signed in on another browser
      // or device: bug of 03/12/2026). The profile is created from it on the server.
      const pending = pendingFromMetadata(user.metadata);
      if (pending) {
        const st = useAppStore.getState();
        if (pending.role === 'owner') st.completeOwnerOnboarding(pending.owner, pending.personal);
        else st.completeSitterOnboarding(pending.sitter, pending.personal);
        if (pending.address) st.setMyAddress(pending.address);
        useAppStore.setState({ profileFor: user.id });
        restored = true;
        restoredSignup = pending.role;
      }
    }
  } else {
    const paths = s.photos.map((p) => p.remotePath).filter((p): p is string => !!p);
    if (paths.length) useAppStore.getState().refreshPhotoUris(await refreshPhotoUrls(paths));
  }
  adoptAccountId(user.id);
  await push(user.id);
  // The sign-up copy kept in the account is no longer needed once the profile is on the server.
  if ((restored || pendingFromMetadata(user.metadata)) && profileOnServer(useAppStore.getState(), user.id)) void clearPendingSignup();
  return { uid: user.id, pushLater: false };
}

/**
 * The account read from the server, once per sign-in: `isAdminSession` starts it while it asks for the admin status
 * (both at the same time), and the account sync takes the same read.
 */
let accountRead: { uid: string; read: Promise<RemoteAccount | undefined> } | undefined;
function accountFor(uid: string): Promise<RemoteAccount | undefined> {
  const read = accountRead?.uid === uid ? accountRead.read : fetchAccount(uid);
  accountRead = undefined;
  return read;
}
async function startAccountRead(): Promise<void> {
  const user = await currentUser();
  if (!user || profileOnServer(useAppStore.getState(), user.id)) return;
  const read = fetchAccount(user.id);
  read.catch(() => undefined); // read (and its error shown) by the account sync
  accountRead = { uid: user.id, read };
}

/**
 * The lists around the account (Pet Sitters, requests, missions, wallet, likes), all read at the same time (speed
 * review of 30/12/2026: one after the other, they took about 15 s after a sign-in), then the live updates.
 */
async function loadAccountData(uid: string): Promise<void> {
  const sitters = loadSitters(uid);
  await Promise.all([sitters, loadRequests(sitters)]);
  goLive(uid);
}

/**
 * The member's profile on this device is named by their account id (requests, threads and missions on the
 * server use it). Profiles made before the account was linked kept a local id (`owner_…`, `sitter_…`): the Pet
 * Sitter then did not find the requests addressed to them (founder's bug report, 02/12/2026).
 */
function adoptAccountId(uid: string) {
  const { owner, mySitter } = useAppStore.getState();
  if (owner && owner.id !== uid) useAppStore.setState({ owner: { ...owner, id: uid } });
  if (mySitter && mySitter.id !== uid) useAppStore.setState({ mySitter: { ...mySitter, id: uid } });
}

/**
 * Requests, mission chats and the member's other lists, read at the same time. `sitters`: the Pet Sitters being
 * read alongside (their usernames name the chats' « @… a lu la fiche de soins »).
 */
async function loadRequests(sitters: Promise<unknown> = Promise.resolve()) {
  const status = useSyncStatus.getState();
  if (status.requests !== 'loaded') status.set('loading');
  try {
    const uid = useAppStore.getState().sync?.uid;
    const requests = fetchRequests().then((rows) => useAppStore.getState().setRemoteRequests(rows));
    // A failed Pet Sitters read is reported by loadAccountData; the chats are still named from the requests.
    const context = Promise.all([requests, sitters.catch(() => undefined)]).then(chatContext);
    await Promise.all([requests, uid ? loadMissions(uid, context) : undefined, uid ? loadMemberLists(uid) : undefined]);
    useSyncStatus.getState().set('loaded');
  } catch (e) {
    // Keep what the screen shows; only a list never loaded turns into « Réessayer ».
    if (useSyncStatus.getState().requests !== 'loaded') useSyncStatus.getState().set('error');
    throw e;
  }
}

/** What the mission chats take from the requests (pets, walks, codes) and the Pet Sitters (usernames). */
function chatContext(): MissionChatContext {
  const { requests, pets } = useAppStore.getState();
  const petNames = Object.fromEntries(
    requests.map((r) => [
      r.id,
      (r.petSummaries?.map((p) => p.name) ?? pets.filter((p) => r.petIds.includes(p.id)).map((p) => p.name)).join(' & '),
    ]),
  );
  const withoutCodes = new Set(requests.filter((r) => !usesHandoverCodes(r.service)).map((r) => r.id));
  const walks = new Map(requests.filter((r) => r.service === 'dogWalking').map((r) => [r.id, r.days] as const));
  const st = useAppStore.getState();
  const sitterHandles = Object.fromEntries(
    [...st.remoteSitters, ...(st.mySitter ? [st.mySitter] : [])].map((s) => [s.id, s.handle] as const),
  );
  return { petNames, withoutCodes, walks, sitterHandles };
}

/** Mission chats (block 3): the missions are read at once, the requests name their pets when they arrive. */
async function loadMissions(uid: string, context: Promise<MissionChatContext>) {
  useAppStore.getState().setRemoteChats(await fetchMissionChats(uid, context));
}

/** The member's own lists, all at the same time: wallet, clients and likes (Pet Sitter), likes and invitations (Owner). */
async function loadMemberLists(uid: string) {
  const st = useAppStore.getState;
  if (st().role === 'sitter') {
    await Promise.all([
      // The money of their missions (wallet).
      fetchWallet(uid).then((w) => st().setWallet(w)),
      // « Mes clients » (Plus): private notes and when each client was last invited.
      Promise.all([fetchClientNotes().catch(() => undefined), fetchSentInvites(uid).catch(() => undefined)]).then(([notes, invitedAt]) => st().setClientData({ notes, invitedAt })),
      // Likes on their Plus photos and stories (the bell of their Accueil, 08/12/2026).
      fetchShowcaseLikeActivity().then((a) => st().setLikeActivity(a), () => undefined),
    ]);
  } else {
    await Promise.all([
      // Likes on their pets' photos (bell and banner), and invitations to book again.
      fetchLikeActivity().then((a) => st().setLikeActivity(a), () => undefined),
      fetchMyInvites().then((invites) => st().setOwnerInvites(invites), () => undefined),
    ]);
  }
}

/** Requests and offers again from the server (after an action, a live change, every minute, back to the app). */
export function refreshRequests(): Promise<void> {
  if (!isSupabaseConfigured || !useAppStore.getState().sync?.uid) return Promise.resolve();
  return enqueue(loadRequests);
}

/**
 * Pull to refresh (UX review, rule 5): requests, missions, wallet and the sitters' agendas from the server. In
 * the demo (no project) there is nothing to read: it resolves at once and the indicator closes.
 */
export async function refreshAll(): Promise<void> {
  await Promise.all([refreshRequests(), refreshSitters()]);
}

/** Sends this device's pending changes now (e.g. the pets, before a request names them). */
export function pushNow(): Promise<void> {
  const uid = useAppStore.getState().sync?.uid;
  if (!isSupabaseConfigured || !uid) return Promise.resolve();
  return enqueue(() => push(uid));
}

/**
 * Signed-in sign-up (Google, Apple): the profile must be on the server before the member moves on (founder's
 * request, 03/12/2026: the account must exist everywhere, not only at Google). The form is also kept in the account
 * (`pending_signup`), so another browser recreates it if this one is closed too soon. True once the server has it.
 */
export async function saveSignupNow(pending: PendingSignup): Promise<boolean> {
  if (!isSupabaseConfigured) return true;
  const user = await currentUser();
  if (!user) return false;
  await savePendingSignup(pending);
  try {
    if (useAppStore.getState().sync?.uid === user.id) await enqueue(() => push(user.id));
    else await syncAccount(15_000);
  } catch {
    // Checked just below: the member is told and can try again; the copy in the account remains.
  }
  const ok = profileOnServer(useAppStore.getState(), user.id);
  if (ok) void clearPendingSignup();
  return ok;
}

let liveFor: string | undefined;
let stopLive: (() => void) | undefined;
let refreshTimer: ReturnType<typeof setTimeout> | undefined;
// Realtime changes come in bursts (an offer writes a thread and an offer): one read for the burst.
const soon = () => {
  if (refreshTimer) clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => void refreshRequests(), 1500);
};

const appVisible = () =>
  Platform.OS === 'web' ? typeof document === 'undefined' || document.visibilityState === 'visible' : AppState.currentState === 'active';

/**
 * Keeps requests, offers, missions and likes in step with the other party through Supabase Realtime only (no
 * polling): the server sends each change (RLS-filtered) and every (re)subscription reads once what changed while
 * the app was not listening. The channels are open only while the app is in the foreground (visible tab): they
 * close when it goes to the background and reopen when it comes back.
 */
function goLive(uid: string) {
  if (liveFor === uid) return;
  stopLive?.();
  liveFor = uid;
  let unwatch: (() => void) | undefined;
  const listen = () => {
    if (unwatch) return;
    const stops = [watchRequests(uid, soon), watchMissions(uid, soon), watchLikes(uid, soon)];
    unwatch = () => stops.forEach((stop) => stop());
    noteActivity(true);
  };
  const pause = () => {
    unwatch?.();
    unwatch = undefined;
  };
  const follow = () => (appVisible() ? listen() : pause());
  let unfollow: () => void;
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', follow);
    unfollow = () => document.removeEventListener('visibilitychange', follow);
  } else {
    const sub = AppState.addEventListener('change', follow);
    unfollow = () => sub.remove();
  }
  follow();
  stopLive = () => {
    pause();
    unfollow();
    liveFor = undefined;
  };
}

/**
 * « Online » for the admin dashboard (last activity within 5 minutes): written when the member uses the app (the
 * app comes to the foreground, a screen opens), at most once every 2 minutes. Nothing is sent on a timer.
 */
let lastActivity = 0;
export function noteActivity(force = false): void {
  if (!liveFor || (!force && Date.now() - lastActivity < 2 * 60_000)) return;
  lastActivity = Date.now();
  void touchActivity();
}

/** Other Pet Sitters' profiles and agendas: read when a screen that shows them opens, at most once every 2 minutes. */
let lastSitters = 0;
export function refreshSittersOnOpen(): void {
  if (Date.now() - lastSitters < 2 * 60_000) return;
  lastSitters = Date.now();
  void refreshSitters();
}

/**
 * Where a signed-in account without an Owner or Pet Sitter profile goes: the admin account to its dashboard
 * (founder's request of 04/12/2026), anyone else to « Owner or Pet Sitter? ».
 */
/** « Continuer avec Google » from a sign-up form: the form to come back to once Google answers (read once). */
const SIGNUP_FORM_KEY = 'auth:signupForm';
export type SignupForm = '/onboarding/owner' | '/onboarding/sitter';
export function rememberSignupForm(form: SignupForm | undefined) {
  if (form) useDraftStore.getState().put(SIGNUP_FORM_KEY, form);
  else useDraftStore.getState().drop(SIGNUP_FORM_KEY);
}
function takeSignupForm(): SignupForm | undefined {
  const v = useDraftStore.getState().drafts[SIGNUP_FORM_KEY];
  rememberSignupForm(undefined);
  return v === '/onboarding/owner' || v === '/onboarding/sitter' ? v : undefined;
}

/** A signed-in account without a 4PetsGo profile: the form it started with Google, else « Owner or Pet Sitter? ». */
export function landingWithoutProfile(): string {
  // Every caller asked `isAdminSession` first (the admin never gets here): no second round trip to the server.
  return takeSignupForm() ?? '/onboarding/role';
}

/**
 * Asked first, right after any sign-in and before the account sync (bug of 04/12/2026: a browser that still held
 * another account's profile went to the normal tabs and the admin never saw the dashboard). The admin account
 * keeps nothing of a member on the device: whatever the device held is forgotten, and nothing is synced.
 */
export async function isAdminSession(): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  // The account is read at the same time (taken by the account sync that follows for a member).
  const [status] = await Promise.all([adminStatus(), startAccountRead().catch(() => undefined)]);
  if (!status.admin) return false;
  accountRead = undefined;
  useAppStore.getState().forgetAccount();
  return true;
}

/**
 * Awaited right after sign-in (or the e-mail confirmation), before choosing the next screen. Never waits more
 * than a few seconds: a slow or failing network must not leave the member on "Connexion en cours…" (the sync
 * carries on in the background).
 */
export function syncAccount(maxWaitMs = 8000): Promise<void> {
  if (!isSupabaseConfigured) return Promise.resolve();
  // Faster sign-in (founder's request of 17/12/2026, « Connexion en cours… » lasted too long): the caller waits only
  // for the account (profile loaded or sent); the Pet Sitters, requests and missions follow in the background (each
  // screen shows them as they arrive). Calls made before the queued sync starts share it instead of syncing twice.
  if (!accountWaiting) {
    let settled: { uid: string; pushLater: boolean } | undefined;
    accountWaiting = enqueue(async () => {
      accountWaiting = undefined;
      settled = await settleAccount();
    });
    void enqueue(async () => {
      if (settled) await Promise.all([settled.pushLater ? push(settled.uid) : undefined, loadAccountData(settled.uid)]);
    });
  }
  return Promise.race([accountWaiting, new Promise<void>((resolve) => setTimeout(resolve, maxWaitMs))]);
}
let accountWaiting: Promise<void> | undefined;

let started = false;
let timer: ReturnType<typeof setTimeout> | undefined;

/** Called once by the root layout once the store is loaded. */
/**
 * Web app open in several tabs: when another tab writes the saved data (sign-out, account deleted, new account),
 * this tab reloads it instead of keeping an old copy in memory and writing it back later.
 */
let followingTabs = false;
const RELOAD_KEY = '4petsgo-tab-reload';

/** The account signed in on this browser right now (Supabase keeps the session in localStorage on the web). */
function signedInUid(): string | undefined {
  try {
    const host = new URL(process.env.EXPO_PUBLIC_SUPABASE_URL ?? '').hostname.split('.')[0];
    const raw = window.localStorage.getItem(`sb-${host}-auth-token`);
    return raw ? ((JSON.parse(raw) as { user?: { id?: string } }).user?.id ?? undefined) : undefined;
  } catch {
    return undefined;
  }
}
function followOtherTabs() {
  if (followingTabs || Platform.OS !== 'web' || typeof window === 'undefined') return;
  followingTabs = true;
  window.addEventListener('storage', (e) => {
    if (e.key !== STORE_KEY) return;
    // Never while this tab is signing in (/auth/…): a reload there would use the one-time code twice and fail
    // (founder's report, 02/12/2026: back from Google, "Adresse confirmée · Me connecter" instead of the role choice).
    if (window.location.pathname.startsWith('/auth/')) return;
    const s = useAppStore.getState();
    const mine = savedIdentity(JSON.stringify({ state: { sync: s.sync, role: s.role, owner: s.owner, mySitter: s.mySitter } }));
    let last = 0;
    try {
      last = Number(window.sessionStorage.getItem(RELOAD_KEY) ?? 0);
    } catch {
      // storage blocked: no reload memory
    }
    const action = tabAction(e.newValue, mine, signedInUid(), last, Date.now());
    if (action === 'reload') {
      try {
        window.sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
      } catch {
        // ignore
      }
      window.location.reload();
    } else if (action === 'reassert') {
      // An old tab wrote an obsolete account: this tab's state goes back into the saved data.
      useAppStore.setState({});
    } else void useAppStore.persist.rehydrate();
  });
}

/**
 * The account was deleted in another browser or device, or its session ended there (founder's request of
 * 05/12/2026: one e-mail, one account, everywhere): this device forgets it at once, ends its own session and goes
 * back to the sign-in screen, which says why. Nothing of it can be written back afterwards (the store holds no
 * account, and the server refuses the old session anyway: ACCOUNT_DELETED).
 */
let ending = false;
async function endSession(kind: SessionEnd): Promise<void> {
  if (ending) return;
  ending = true;
  try {
    if (timer) clearTimeout(timer);
    useAppStore.getState().forgetAccount();
    dropDrafts('');
    await supabase?.auth.signOut({ scope: 'local' }).catch(() => undefined);
    router.replace(`/welcome?signin=1&ended=${kind}`);
  } finally {
    setTimeout(() => (ending = false), 3000);
  }
}

export function startAccountSync(): void {
  followOtherTabs();
  if (started || !supabase) return;
  started = true;
  // The account deleted on this device (Réglages) is not « deleted elsewhere ».
  onAccountGone(() => {
    if (!signingOutHere) void endSession('deleted');
  });
  supabase.auth.onAuthStateChange((event, session) => {
    // While ending a deleted account here, its own local sign-out is not a second event to handle.
    // A sign-in finishing on /auth/… (link, Google) is never interrupted: its own sync sorts out the device's data.
    const onAuthPage = Platform.OS === 'web' && typeof window !== 'undefined' && window.location.pathname.startsWith('/auth/');
    if (!ending && !onAuthPage && endedElsewhere(event, !!session, !!useAppStore.getState().sync?.uid, signingOutHere)) setTimeout(() => void endSession('ended'), 0);
    // On /auth/… the page runs its own sync once the admin check is done: a second one here only made the sign-in
    // wait twice as long (17/12/2026).
    else if ((event === 'INITIAL_SESSION' || event === 'SIGNED_IN') && !onAuthPage) setTimeout(() => void syncAccount(), 0);
  });
  useAppStore.subscribe((s, prev) => {
    if (!s.sync?.uid) return;
    if (s.pets === prev.pets && s.photos === prev.photos && s.owner === prev.owner && s.mySitter === prev.mySitter && s.personal === prev.personal && s.myAddress === prev.myAddress && s.role === prev.role && s.language === prev.language && s.theme === prev.theme) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      const uid = useAppStore.getState().sync?.uid;
      if (uid) void enqueue(() => push(uid));
    }, 800);
  });
}

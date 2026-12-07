import { useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { isExpired, profileRoom, storyExpiry } from '@/features/photos/stories';
import type { LikeActivity } from '@/features/likes/likes';
import type { ClubWatch } from '@/features/club/club';

import type {
  Country,
  DayLoad,
  BookingRequest,
  OfferParty,
  OwnerLocation,
  OwnerProfile,
  PersonalDetails,
  PetPhoto,
  PetProfile,
  Role,
  ServiceType,
  SitterProfile,
} from '@/domain/types';
import {
  agreedOffer,
  applyExpiry,
  cancelRequest,
  createRequest,
  NEGOTIATION_ERROR_MESSAGES,
  NegotiationError,
  respond,
  type NegotiationAction,
} from '@/features/booking/negotiation';
import type { ContractDraft } from '@/features/contract/contract';
import { PICKUP_REASON_LABELS, type ChatFile, type ChatMessage, type ChatParty, type FirstNightUpdate, type LocalReview, type MissionChat, type PickupReason, type WalkUpdate } from '@/features/chat/types';
import { localDay, usesHandoverCodes } from '@/features/booking/missionFlow';
import { firstNightReward } from '@/features/levels/levels';
import { reviewRating } from '@/features/reviews/criteria';
import type { DirectChat, PeerKind } from '@/features/messages/inbox';
import type { Language } from '@/i18n/translate';
import type { ServerMissionMoney } from '@/features/wallet/wallet';
import type { ClientInvite, ShowcasePhoto } from '@/lib/remote';
import type { ExtraPrices, RequestExtra } from '@/features/extras/extras';
import { CITIES, getCity } from '@/features/sitters/cities';
import { bookedDaysBySitter, withBookings } from '@/features/sitters/availability';
import { loadsFromRequests, mergeLoads } from '@/features/sitters/capacity';
import { DEMO_SITTERS } from '@/features/sitters/demoSitters';
import { DEMO_MODE } from '@/config/demo';
import { isSupabaseConfigured } from '@/lib/supabase';

import { newId } from './ids';
import { deletePhotoFile, persistPhoto } from './photoStorage';
import { handleStatus } from '@/features/account/signup';
import { uniqueHandle } from '@/features/owners/handle';
import { cleanEmail, cleanJson, cleanText } from '@/features/security/sanitize';

/** Demo sitters only in the demo: development, the founder's preview build, or no Supabase project (E2E). */
const SHOW_DEMO_SITTERS = DEMO_MODE || !isSupabaseConfigured;

export type Result = { ok: true } | { ok: false; error: string };

type State = {
  role?: Role;
  owner?: OwnerProfile;
  /** The user's own sitter profile when role = sitter. */
  mySitter?: SitterProfile;
  pets: PetProfile[];
  photos: PetPhoto[];
  requests: BookingRequest[];
  /** Mission chats keyed by request id (local demo until Supabase is connected). */
  chats: Record<string, MissionChat>;
  /** Pet Sitter: money of each mission from the server (wallet tab); absent in the demo. */
  wallet?: Record<string, ServerMissionMoney>;
  favoriteSitterIds: string[];
  /** Pet Sitter Pro (« Mes clients »): private note per client (Owner id) and when each was last invited. */
  clientNotes?: Record<string, string>;
  clientInvitedAt?: Record<string, string>;
  /** Pet Sitter Pro (« Ma vitrine »): gallery of their own profile (cache of the server; on the device in the demo). */
  myShowcase?: ShowcasePhoto[];
  /** Owner: invitations to book again from Pet Sitters (server, last 30 days). */
  ownerInvites?: ClientInvite[];
  /** Owner Club: availability alerts (favourites that free days, new Pro Pet Sitters near home), on this device. */
  clubWatch?: ClubWatch;
  /** Priority alerts already read on this device (e.g. "cancel:<request id>"). */
  dismissedAlerts?: string[];
  /** Contrat de garde: what the Owner filled in the app before printing, by request id (this device only). */
  contractDrafts?: Record<string, ContractDraft>;
  /** Owner: likes on my pets' photos by other members (server), and when I last looked at them. */
  likeActivity?: LikeActivity[];
  likesSeenAt?: string;
  /** Direct conversations outside missions, keyed by the other member's id (local until Supabase). */
  directChats: Record<string, DirectChat>;
  /** Interface language chosen in the settings (device language until then). */
  language?: Language;
  /** The showcase pages before sign-in have been seen (shown again after "Supprimer mes données"). */
  introSeen?: boolean;
  /** Private personal details from the sign-up (never the password). */
  personal?: PersonalDetails;
  /**
   * Account created with e-mail + password, waiting for the address to be confirmed (Supabase refuses to sign in
   * before). `next` is where the member goes once confirmed. Only set when a Supabase project is configured.
   */
  authPending?: { email: string; next: string };
  /**
   * The account in whose session this device's profile was made (`uid`, or 'signup' before any account exists).
   * A profile with no such mark (written by an old version of the app, e.g. a tab left open) is never sent to an
   * account that has no profile on the server (founder's bug report, 02/12/2026).
   */
  profileFor?: string;
  /**
   * Link with the Supabase account (phase 2): `uid` of the signed-in member, a hash per synced row (features/sync)
   * and the server id of objects created on this device before it was linked.
   */
  sync?: { uid: string; hashes: Record<string, string>; remoteIds: Record<string, string> };
  /** Pet Sitters registered on 4PetsGo (Supabase), shown in search instead of the demo sitters. */
  remoteSitters: SitterProfile[];
  /** Days taken by missions on the server, per registered Pet Sitter (sitter_booked_days). */
  remoteBooked: Record<string, string[]>;
  /** What each coming day holds, per registered Pet Sitter (sitter_day_loads: stays, visits, walks). */
  remoteLoads?: Record<string, Record<string, DayLoad>>;
};

type Actions = {
  completeOwnerOnboarding: (input: { firstName: string; cityId: string; location?: OwnerLocation }) => void;
  /** `handle` is the username chosen at sign-up when it is free; otherwise one is suggested. */
  completeSitterOnboarding: (profile: Omit<SitterProfile, 'handle'> & { handle?: string }, personal?: PersonalDetails) => void;
  updateMySitter: (patch: Partial<SitterProfile>) => void;
  /** Phase 1 demo only (dev builds): Owner Club purchase arrives with Superwall in phase 3. */
  setOwnerClubDemo: (value: boolean) => void;
  toggleFavoriteSitter: (sitterId: string) => void;
  /** Owner's search position (GPS or typed address); the city follows so country and currency stay right. */
  setOwnerLocation: (location: OwnerLocation, cityId: string) => void;
  clearOwnerLocation: () => void;
  setLanguage: (language: Language) => void;
  markIntroSeen: () => void;
  setAuthPending: (pending: { email: string; next: string } | undefined) => void;
  /** Settings: country (and so currency and minimum prices). A position in the other country is cleared. */
  setOwnerCountry: (country: Country) => void;
  /** Profile pencil: first name and profile photo. */
  updateOwner: (patch: { firstName?: string; photoUri?: string }) => Promise<void>;
  /** Pet Sitter's pencil: photo, first name and presentation (the username never changes). */
  updateSitterProfile: (patch: { firstName?: string; photoUri?: string; bio?: string; area?: { cityId: string; town?: string; location: { lat: number; lng: number } } }) => Promise<void>;
  sendDirectMessage: (peerId: string, peerKind: PeerKind, message: { body?: string; file?: ChatFile }) => void;
  addPet: (pet: Omit<PetProfile, 'id' | 'ownerId' | 'createdAt'>) => string;
  updatePet: (id: string, patch: Partial<PetProfile>) => void;
  deletePet: (id: string) => void;
  /** `kind`: 'profile' (kept, 6 per pet: only the room left is added) or 'story' (24 h, then erased). */
  addPhotos: (petId: string, assets: { uri: string; width?: number; height?: number }[], kind?: 'profile' | 'story') => Promise<string[]>;
  /** Removes the stories older than 24 h from this device (and, through the sync, from the server). */
  pruneStories: () => void;
  updatePhoto: (id: string, patch: Pick<PetPhoto, 'caption'>) => void;
  deletePhoto: (id: string) => void;
  setMainPhoto: (petId: string, photoId: string | undefined) => void;
  sendRequest: (input: {
    petIds: string[];
    service: ServiceType;
    startDate: string;
    days: number;
    initialPrices: Record<string, number>;
    floorCents: number;
    note?: string;
    extras?: RequestExtra[];
    extraPrices?: ExtraPrices;
    extrasBySitter?: Record<string, RequestExtra[]>;
    trialDate?: string;
    trialCents?: number;
  }) => { ok: true; id: string } | { ok: false; error: string };
  respondToOffer: (args: {
    requestId: string;
    sitterId: string;
    party: OfferParty;
    action: NegotiationAction;
    floorCents: number;
  }) => Result;
  cancel: (requestId: string) => Result;
  refreshExpiry: () => void;
  /** Phase 2 stand-in for payment (founder-approved): opens the chat and creates the drop-off code. */
  confirmMission: (requestId: string) => Result;
  sendChatMessage: (requestId: string, from: ChatParty, body: string) => void;
  sendChatFile: (requestId: string, from: ChatParty, file: ChatFile) => void;
  answerFirstNight: (requestId: string, answer: Pick<FirstNightUpdate, 'night' | 'morning' | 'comment' | 'photo'>) => Result;
  /** Dog walk (demo on this device): a Walk Update sent during the walk. */
  sendWalkUpdate: (requestId: string, update: Omit<WalkUpdate, 'sentAt' | 'rewardPoints'>) => Result;
  /** Sitter generates the pick-up code (always available while in progress). Early end needs a reason. */
  generatePickupCode: (requestId: string, reason?: PickupReason) => { ok: true; code: string } | { ok: false; error: string };
  /** Dev-only: move the demo clock forward to show the 48 h photo reminders. */
  advanceDemoClock: (requestId: string, hours: number) => void;
  /** Bilateral review after completion (4 criteria, 1–5). */
  submitReview: (requestId: string, role: ChatParty, criteria: Record<string, number>, comment?: string) => Result;
  /** Owner types the pick-up code → mission completed. */
  enterPickupCode: (requestId: string, code: string) => 'completed' | 'invalid';
  /** Sitter types the drop-off code at hand-over → mission starts; the First Night Update appears only then. */
  enterDropoffCode: (requestId: string, code: string) => 'started' | 'invalid' | 'locked_out';
  /** Visits and walks (no codes): the Pet Sitter starts the mission from its first day. */
  startMissionNow: (requestId: string) => Result;
  /** Visits and walks: the Pet Sitter ends the mission (a reason before the last day); the Owner then confirms. */
  requestMissionEnd: (requestId: string, reason?: PickupReason) => Result;
  /** Visits and walks: the Owner confirms the end (« Tout s'est bien passé »). */
  confirmMissionEnd: (requestId: string) => Result;
  resetAll: () => void;
  /** Account sync (store/accountSync.ts) records what reached the server. */
  setSync: (sync: State['sync']) => void;
  /** Replaces this device's profile, pets and photos with the account found on the server. */
  loadAccount: (account: Pick<State, 'role' | 'owner' | 'mySitter' | 'personal' | 'pets' | 'photos' | 'sync'>) => void;
  setRemoteSitters: (sitters: SitterProfile[], booked?: Record<string, string[]>, loads?: Record<string, Record<string, DayLoad>>) => void;
  /** Requests read from the server (signed-in account): they replace the requests of this device. */
  setRemoteRequests: (requests: BookingRequest[]) => void;
  /** Mission chats from the server (they replace the previous server ones; demo chats of this device stay). */
  setRemoteChats: (chats: MissionChat[]) => void;
  /** Pet Sitter: the server's missions and wallet entries, by request id (wallet tab). */
  setWallet: (wallet: Record<string, ServerMissionMoney>) => void;
  setClientNote: (ownerId: string, note: string) => void;
  setClientData: (data: { notes?: Record<string, string>; invitedAt?: Record<string, string> }) => void;
  setOwnerInvites: (invites: ClientInvite[]) => void;
  setMyShowcase: (photos: ShowcasePhoto[]) => void;
  /** Signed photo URLs last a week: new ones at each start. */
  refreshPhotoUris: (byPath: Record<string, string>) => void;
  dismissAlert: (key: string) => void;
  setLikeActivity: (likes: LikeActivity[]) => void;
  markLikesSeen: () => void;
  /** Sign-out: this device forgets the account (language and showcase pages stay). */
  forgetAccount: () => void;
  setClubWatch: (w: ClubWatch | undefined) => void;
  setContractDraft: (requestId: string, draft: ContractDraft) => void;
  /** Owner Club demo (no Supabase project): member on this device for a year, or not. */
  setClubDemo: (member: boolean) => void;
};

/** Usernames already used locally (demo sitters and this device's profiles): a new one must differ. */
export const takenHandles = (s: Pick<State, 'owner' | 'mySitter'>) =>
  [...DEMO_SITTERS.map((x) => x.handle), s.owner?.handle, s.mySitter?.handle].filter((h): h is string => !!h);

/** Chat clock (real time, shifted by the dev-only demo offset). */
export const chatNow = (chat: MissionChat) => new Date(Date.now() + (chat.demoOffsetHours ?? 0) * 3600_000).toISOString();

/** Key of the data saved on this device (localStorage on the web). */
/** Length of a Pet Sitter's presentation (the server accepts up to 1500). */
export const SITTER_BIO_MAX = 600;

/** A Pet Sitter's public position: rounded to 0.01° (about 1 km), as at sign-up. */
export const publicArea = (p: { lat: number; lng: number }) => ({ lat: Math.round(p.lat * 100) / 100, lng: Math.round(p.lng * 100) / 100 });

export const STORE_KEY = '4petsgo-local-v1';

const initial: State = { pets: [], photos: [], requests: [], chats: {}, favoriteSitterIds: [], directChats: {}, remoteSitters: [], remoteBooked: {} };

const toMessage = (e: unknown) =>
  e instanceof NegotiationError ? NEGOTIATION_ERROR_MESSAGES[e.code] : 'Une erreur inattendue est survenue.';

export const useAppStore = create<State & Actions>()(
  persist(
    (set, get) => ({
      ...initial,

      completeOwnerOnboarding: ({ firstName, cityId, location }) =>
        set({
          role: 'owner',
          profileFor: get().sync?.uid ?? 'signup',
          owner: {
            id: newId('owner'),
            // Everything a member types is cleaned before it is kept (and again by the database).
            firstName: cleanText(firstName, { maxLength: 60 }),
            handle: uniqueHandle(cleanText(firstName), takenHandles(get())),
            cityId,
            ownerClub: false,
            // The address or position given at sign-up is also the search position of the map.
            location,
          },
        }),

      completeSitterOnboarding: (rawProfile, rawPersonal) =>
        set((s) => {
          const profile = { ...cleanJson(rawProfile), firstName: cleanText(rawProfile.firstName, { maxLength: 60 }), bio: cleanText(rawProfile.bio, { multiline: true, maxLength: 1500 }) };
          const personal = rawPersonal && { ...rawPersonal, lastName: cleanText(rawPersonal.lastName, { maxLength: 80 }), email: cleanEmail(rawPersonal.email) };
          const taken = takenHandles(s);
          const chosen = profile.handle && handleStatus(profile.handle, taken) === 'free' ? profile.handle.replace(/^@/, '') : undefined;
          return { role: 'sitter', profileFor: s.sync?.uid ?? 'signup', personal: personal ?? s.personal, mySitter: { ...profile, handle: chosen ?? uniqueHandle(profile.firstName, taken) } };
        }),

      updateMySitter: (patch) => set((s) => (s.mySitter ? { mySitter: { ...s.mySitter, ...cleanJson(patch) } } : s)),

      setOwnerClubDemo: (value) => set((s) => (s.owner ? { owner: { ...s.owner, ownerClub: value, clubUntil: value ? s.owner.clubUntil : undefined } } : s)),

      setOwnerLocation: (location, cityId) => set((s) => (s.owner ? { owner: { ...s.owner, location, cityId } } : s)),
      setLanguage: (language) => set({ language }),
      markIntroSeen: () => set({ introSeen: true }),
      setAuthPending: (authPending) => set({ authPending }),
      clearOwnerLocation: () => set((s) => (s.owner ? { owner: { ...s.owner, location: undefined } } : s)),
      setOwnerCountry: (country) =>
        set((s) => {
          if (!s.owner || getCity(s.owner.cityId).country === country) return s;
          const cityId = CITIES.find((c) => c.country === country)!.id;
          return { owner: { ...s.owner, cityId, location: undefined } };
        }),
      updateOwner: async ({ firstName, photoUri }) => {
        const owner = get().owner;
        if (!owner) return;
        let uri = owner.photoUri;
        if (photoUri && photoUri !== owner.photoUri) {
          uri = await persistPhoto(photoUri, newId('avatar'));
          if (owner.photoUri) deletePhotoFile(owner.photoUri);
        }
        const name = firstName ? cleanText(firstName, { maxLength: 60 }) : undefined;
        set((s) => (s.owner ? { owner: { ...s.owner, firstName: name || s.owner.firstName, photoUri: uri } } : s));
      },
      updateSitterProfile: async ({ firstName, photoUri, bio, area }) => {
        const sitter = get().mySitter;
        if (!sitter) return;
        let uri = sitter.photoUri;
        if (photoUri && photoUri !== sitter.photoUri) {
          uri = await persistPhoto(photoUri, newId('avatar'));
          if (sitter.photoUri) deletePhotoFile(sitter.photoUri);
        }
        const name = firstName ? cleanText(firstName, { maxLength: 60 }) : undefined;
        const text = bio === undefined ? undefined : cleanText(bio, { multiline: true, maxLength: SITTER_BIO_MAX });
        set((s) =>
          s.mySitter
            ? {
                mySitter: {
                  ...s.mySitter,
                  firstName: name || s.mySitter.firstName,
                  photoUri: uri,
                  bio: text ?? s.mySitter.bio,
                  // A new area: only a position rounded to 0.01° (about 1 km) is kept, never the address.
                  ...(area ? { cityId: area.cityId, town: area.town, location: publicArea(area.location) } : null),
                },
              }
            : s,
        );
      },
      sendDirectMessage: (peerId, peerKind, { body, file }) => {
        const text = body ? cleanText(body, { multiline: true, maxLength: 2000 }) : '';
        if (!text && !file) return;
        const from: ChatParty = get().role === 'sitter' ? 'sitter' : 'owner';
        const m: ChatMessage = { id: newId('dm'), from, kind: file ? 'file' : 'text', body: text || undefined, file, createdAt: new Date().toISOString() };
        set((s) => {
          const chat = s.directChats[peerId] ?? { peerId, peerKind, messages: [] };
          return { directChats: { ...s.directChats, [peerId]: { ...chat, messages: [...chat.messages, m] } } };
        });
      },

      toggleFavoriteSitter: (sitterId) =>
        set((s) => ({
          favoriteSitterIds: s.favoriteSitterIds.includes(sitterId)
            ? s.favoriteSitterIds.filter((id) => id !== sitterId)
            : [...s.favoriteSitterIds, sitterId],
        })),

      addPet: (pet) => {
        const id = newId('pet');
        const ownerId = get().owner?.id ?? 'local-owner';
        set((s) => ({ pets: [...s.pets, { ...cleanJson(pet), id, ownerId, createdAt: new Date().toISOString() }] }));
        return id;
      },

      updatePet: (id, patch) => set((s) => ({ pets: s.pets.map((p) => (p.id === id ? { ...p, ...cleanJson(patch), id } : p)) })),

      deletePet: (id) => {
        const toRemove = get().photos.filter((ph) => ph.petId === id);
        toRemove.forEach((ph) => deletePhotoFile(ph.uri));
        set((s) => ({ pets: s.pets.filter((p) => p.id !== id), photos: s.photos.filter((ph) => ph.petId !== id) }));
      },

      addPhotos: async (petId, assets, kind = 'profile') => {
        const created: PetPhoto[] = [];
        const take = kind === 'profile' ? assets.slice(0, profileRoom(get().photos, petId)) : assets;
        for (const a of take) {
          const id = newId('ph');
          const uri = await persistPhoto(a.uri, id);
          const createdAt = new Date().toISOString();
          created.push({ id, petId, uri, width: a.width, height: a.height, createdAt, ...(kind === 'story' ? { kind, expiresAt: storyExpiry(createdAt) } : null) });
        }
        set((s) => ({ photos: [...s.photos, ...created] }));
        return created.map((c) => c.id);
      },

      pruneStories: () => {
        const now = Date.now();
        const expired = get().photos.filter((p) => isExpired(p, now));
        if (!expired.length) return;
        expired.forEach((ph) => deletePhotoFile(ph.uri));
        const ids = new Set(expired.map((p) => p.id));
        set((s) => ({ photos: s.photos.filter((p) => !ids.has(p.id)) }));
      },

      updatePhoto: (id, patch) => set((s) => ({ photos: s.photos.map((p) => (p.id === id ? { ...p, ...cleanJson(patch) } : p)) })),

      deletePhoto: (id) => {
        const ph = get().photos.find((p) => p.id === id);
        if (ph) deletePhotoFile(ph.uri);
        set((s) => ({
          photos: s.photos.filter((p) => p.id !== id),
          pets: s.pets.map((p) => (p.mainPhotoId === id ? { ...p, mainPhotoId: undefined } : p)),
        }));
      },

      setMainPhoto: (petId, photoId) =>
        set((s) => ({ pets: s.pets.map((p) => (p.id === petId ? { ...p, mainPhotoId: photoId } : p)) })),

      sendRequest: (input) => {
        const owner = get().owner;
        if (!owner) return { ok: false, error: 'Profil propriétaire introuvable.' };
        try {
          const req = createRequest({
            ...input,
            note: input.note ? cleanText(input.note, { multiline: true, maxLength: 400 }) : undefined,
            ownerId: owner.id,
            country: getCity(owner.cityId).country,
            now: new Date().toISOString(),
          });
          set((s) => ({ requests: [req, ...s.requests] }));
          return { ok: true, id: req.id };
        } catch (e) {
          return { ok: false, error: toMessage(e) };
        }
      },

      respondToOffer: ({ requestId, sitterId, party, action, floorCents }) => {
        // Single synchronous read-modify-write: the lock check and the write happen atomically
        // on the client. Phase 2 moves this to a transactional Postgres function.
        let result: Result = { ok: true };
        set((s) => {
          const req = s.requests.find((r) => r.id === requestId);
          if (!req) {
            result = { ok: false, error: 'Demande introuvable.' };
            return s;
          }
          try {
            const next = respond(req, { sitterId, party, action, floorCents, now: new Date().toISOString() });
            return { requests: s.requests.map((r) => (r.id === requestId ? next : r)) };
          } catch (e) {
            result = { ok: false, error: toMessage(e) };
            // Persist expiry side effects even when the action is refused.
            const refreshed = applyExpiry(req, new Date().toISOString());
            return refreshed === req ? s : { requests: s.requests.map((r) => (r.id === requestId ? refreshed : r)) };
          }
        });
        return result;
      },

      cancel: (requestId) => {
        let result: Result = { ok: true };
        set((s) => {
          const req = s.requests.find((r) => r.id === requestId);
          if (!req) return s;
          try {
            return { requests: s.requests.map((r) => (r.id === requestId ? cancelRequest(req) : r)) };
          } catch (e) {
            result = { ok: false, error: toMessage(e) };
            return s;
          }
        });
        return result;
      },

      refreshExpiry: () => {
        const now = new Date().toISOString();
        set((s) => {
          const next = s.requests.map((r) => applyExpiry(r, now));
          return next.some((r, i) => r !== s.requests[i]) ? { requests: next } : s;
        });
      },

      confirmMission: (requestId) => {
        const req = get().requests.find((r) => r.id === requestId);
        if (!req || req.status !== 'locked') return { ok: false, error: 'La mission n’est pas encore verrouillée.' };
        if (get().chats[requestId]) return { ok: true };
        const now = new Date().toISOString();
        const chat: MissionChat = {
          requestId,
          status: 'confirmed',
          dropoffCode: String(Math.floor(Math.random() * 1_000_000)).padStart(6, '0'),
          dropoffAttempts: 0,
          confirmedAt: now,
          messages: [
            { id: newId('msg'), from: 'system', kind: 'event', body: 'Mission verrouillée · le chat est ouvert', createdAt: now },
          ],
          firstNight: { status: 'pending', rewardPoints: firstNightReward({ answers: 2 }) },
          // A dog walk gets Walk Updates (one per walk) instead of the First Night Update.
          ...(req.service === 'dogWalking' ? { walkUpdates: [], walksTotal: Math.max(1, req.days) } : {}),
          // « Nuit d'essai » of the agreed offer.
          ...(() => {
            const o = agreedOffer(req);
            return req.trialDate && o?.trialCents !== undefined ? { trial: { date: req.trialDate, cents: o.trialCents, status: 'pending' as const } } : {};
          })(),
        };
        set((s) => ({ chats: { ...s.chats, [requestId]: chat } }));
        return { ok: true };
      },

      advanceDemoClock: (requestId, hours) =>
        set((s) => {
          const chat = s.chats[requestId];
          if (!chat) return s;
          return { chats: { ...s.chats, [requestId]: { ...chat, demoOffsetHours: (chat.demoOffsetHours ?? 0) + hours } } };
        }),

      submitReview: (requestId, role, criteria, comment) => {
        const chat = get().chats[requestId];
        if (!chat || chat.status !== 'completed') return { ok: false, error: 'La mission n’est pas terminée.' };
        if (chat.reviews?.[role]) return { ok: false, error: 'Vous avez déjà donné votre avis.' };
        const rating = reviewRating(criteria, role);
        if (rating == null) return { ok: false, error: 'Notez chaque critère.' };
        const review: LocalReview = { criteria, rating, comment: cleanText(comment, { multiline: true, maxLength: 1000 }) || undefined, createdAt: chatNow(chat) };
        set((s) => ({ chats: { ...s.chats, [requestId]: { ...chat, reviews: { ...chat.reviews, [role]: review } } } }));
        return { ok: true };
      },

      enterDropoffCode: (requestId, code) => {
        const chat = get().chats[requestId];
        if (!chat || chat.status !== 'confirmed') return 'invalid';
        if (chat.dropoffAttempts >= 5) return 'locked_out';
        if (code.replace(/\s/g, '') !== chat.dropoffCode) {
          set((s) => ({ chats: { ...s.chats, [requestId]: { ...chat, dropoffAttempts: chat.dropoffAttempts + 1 } } }));
          return chat.dropoffAttempts + 1 >= 5 ? 'locked_out' : 'invalid';
        }
        const now = chatNow(chat);
        const pets = get().pets.filter((p) => get().requests.find((r) => r.id === requestId)?.petIds.includes(p.id));
        const petName = pets.map((p) => p.name).join(' & ') || 'L’animal';
        set((s) => ({
          chats: {
            ...s.chats,
            [requestId]: {
              ...chat,
              status: 'in_progress',
              startedAt: now,
              messages: [
                ...chat.messages,
                { id: newId('msg'), from: 'system', kind: 'event', body: `${petName} a été remis au Pet Sitter · mission commencée`, createdAt: now },
                // The First Night Update only exists once the pet has been handed over.
                { id: newId('msg'), from: 'system', kind: 'firstNight', createdAt: now },
              ],
            },
          },
        }));
        return 'started';
      },

      generatePickupCode: (requestId, reason) => {
        const chat = get().chats[requestId];
        const req = get().requests.find((r) => r.id === requestId);
        if (!chat || !req || chat.status !== 'in_progress') return { ok: false, error: 'La mission n’a pas commencé.' };
        const end = new Date(`${req.startDate}T12:00:00`);
        end.setDate(end.getDate() + (req.service === 'dogWalking' ? 0 : req.days - 1));
        const lastDay = new Date().setHours(23, 59, 59, 999) >= end.getTime();
        const finalReason: PickupReason = lastDay ? 'completed' : (reason ?? 'completed');
        if (!lastDay && finalReason === 'completed') return { ok: false, error: 'Indiquez pourquoi la mission se termine plus tôt.' };
        const code = String(Math.floor(Math.random() * 1_000_000)).padStart(6, '0');
        const now = chatNow(chat);
        set((s) => ({
          chats: {
            ...s.chats,
            [requestId]: {
              ...chat,
              pickupCode: code,
              pickupReason: finalReason,
              messages: [
                ...chat.messages,
                // The reason is visible to both; the code itself never appears in a message.
                { id: newId('msg'), from: 'system', kind: 'event', body: `Code de fin de mission généré · ${PICKUP_REASON_LABELS[finalReason]}`, createdAt: now },
              ],
            },
          },
        }));
        return { ok: true, code };
      },

      startMissionNow: (requestId) => {
        const chat = get().chats[requestId];
        const req = get().requests.find((r) => r.id === requestId);
        if (!chat || !req || chat.status !== 'confirmed') return { ok: false, error: 'Cette action n’est plus possible à cette étape de la mission.' };
        if (usesHandoverCodes(req.service)) return { ok: false, error: 'Une garde commence et se termine avec les codes de remise.' };
        if (localDay(new Date(chatNow(chat))) < req.startDate) return { ok: false, error: 'La mission commence le premier jour prévu.' };
        const now = chatNow(chat);
        set((s) => ({
          chats: {
            ...s.chats,
            [requestId]: {
              ...chat,
              status: 'in_progress',
              startedAt: now,
              messages: [
                ...chat.messages,
                { id: newId('msg'), from: 'system', kind: 'event', body: 'Le Pet Sitter a commencé la mission', createdAt: now },
                // A dog walk has Walk Updates instead of the First Night Update.
                ...(req.service === 'dogWalking' ? [] : [{ id: newId('msg'), from: 'system' as const, kind: 'firstNight' as const, createdAt: now }]),
              ],
            },
          },
        }));
        return { ok: true };
      },

      requestMissionEnd: (requestId, reason) => {
        const chat = get().chats[requestId];
        const req = get().requests.find((r) => r.id === requestId);
        if (!chat || !req || chat.status !== 'in_progress') return { ok: false, error: 'La mission n’a pas commencé.' };
        if (chat.endRequestedAt) return { ok: false, error: 'La fin de la mission est déjà indiquée.' };
        const end = new Date(`${req.startDate}T12:00:00`);
        end.setDate(end.getDate() + (req.service === 'dogWalking' ? 0 : req.days - 1));
        const lastDay = new Date().setHours(23, 59, 59, 999) >= end.getTime();
        const finalReason: PickupReason = lastDay ? 'completed' : (reason ?? 'completed');
        if (!lastDay && finalReason === 'completed') return { ok: false, error: 'Indiquez pourquoi la mission se termine plus tôt.' };
        const now = chatNow(chat);
        set((s) => ({
          chats: {
            ...s.chats,
            [requestId]: {
              ...chat,
              endRequestedAt: now,
              endReason: finalReason,
              messages: [
                ...chat.messages,
                { id: newId('msg'), from: 'system', kind: 'event', body: `Le Pet Sitter a terminé la mission · ${PICKUP_REASON_LABELS[finalReason]}`, createdAt: now },
              ],
            },
          },
        }));
        return { ok: true };
      },

      confirmMissionEnd: (requestId) => {
        const chat = get().chats[requestId];
        if (!chat || chat.status !== 'in_progress') return { ok: false, error: 'Cette action n’est plus possible à cette étape de la mission.' };
        if (!chat.endRequestedAt) return { ok: false, error: 'Le Pet Sitter n’a pas encore terminé la mission.' };
        const now = chatNow(chat);
        set((s) => ({
          chats: {
            ...s.chats,
            [requestId]: {
              ...chat,
              status: 'completed',
              endedAt: now,
              messages: [...chat.messages, { id: newId('msg'), from: 'system', kind: 'event', body: 'Mission terminée', createdAt: now }],
            },
          },
        }));
        return { ok: true };
      },

      enterPickupCode: (requestId, code) => {
        const chat = get().chats[requestId];
        if (!chat || chat.status !== 'in_progress' || !chat.pickupCode) return 'invalid';
        if (code.replace(/\s/g, '') !== chat.pickupCode) return 'invalid';
        const now = chatNow(chat);
        set((s) => ({
          chats: {
            ...s.chats,
            [requestId]: {
              ...chat,
              status: 'completed',
              endedAt: now,
              pickupCode: undefined,
              messages: [...chat.messages, { id: newId('msg'), from: 'system', kind: 'event', body: 'Animal récupéré · mission terminée', createdAt: now }],
            },
          },
        }));
        return 'completed';
      },

      // Messages are append-only: there is deliberately no edit/delete action (founder rule).
      sendChatMessage: (requestId, from, body) => {
        const text = cleanText(body, { multiline: true, maxLength: 2000 });
        if (!text) return;
        set((s) => {
          const chat = s.chats[requestId];
          if (!chat) return s;
          const msg: ChatMessage = { id: newId('msg'), from, kind: 'text', body: text, createdAt: chatNow(chat) };
          return { chats: { ...s.chats, [requestId]: { ...chat, messages: [...chat.messages, msg] } } };
        });
      },

      sendChatFile: (requestId, from, file) =>
        set((s) => {
          const chat = s.chats[requestId];
          if (!chat) return s;
          const msg: ChatMessage = { id: newId('msg'), from, kind: 'file', file: { ...file, name: cleanText(file.name, { maxLength: 200 }) }, createdAt: chatNow(chat) };
          return { chats: { ...s.chats, [requestId]: { ...chat, messages: [...chat.messages, msg] } } };
        }),

      answerFirstNight: (requestId, answer) => {
        const chat = get().chats[requestId];
        if (!chat) return { ok: false, error: 'Chat introuvable.' };
        if (chat.status !== 'in_progress') return { ok: false, error: 'Le First Night Update arrive après la remise de l’animal.' };
        if (chat.firstNight.status === 'answered') return { ok: false, error: 'Le First Night Update a déjà été envoyé.' };
        if (!answer.night || !answer.morning) return { ok: false, error: 'Répondez aux deux questions.' };
        const now = chatNow(chat);
        set((s) => ({
          chats: {
            ...s.chats,
            [requestId]: {
              ...chat,
              firstNight: {
                ...chat.firstNight,
                ...answer,
                comment: cleanText(answer.comment, { multiline: true, maxLength: 600 }) || undefined,
                status: 'answered',
                answeredAt: now,
                rewardPoints: firstNightReward({ answers: 2, comment: answer.comment }),
              },
            },
          },
        }));
        return { ok: true };
      },

      sendWalkUpdate: (requestId, update) => {
        const chat = get().chats[requestId];
        if (!chat?.walkUpdates) return { ok: false, error: 'Chat introuvable.' };
        if (chat.status !== 'in_progress' || chat.endRequestedAt) return { ok: false, error: 'Le Walk Update s’envoie pendant la promenade.' };
        if (update.index < 1 || update.index > (chat.walksTotal ?? 1)) return { ok: false, error: 'Cette promenade n’existe pas.' };
        if (chat.walkUpdates.some((w) => w.index === update.index)) return { ok: false, error: 'Le Walk Update de cette promenade a déjà été envoyé.' };
        const now = chatNow(chat);
        const comment = cleanText(update.comment, { multiline: true, maxLength: 600 }) || undefined;
        const w: WalkUpdate = { ...update, comment, sentAt: now, rewardPoints: firstNightReward({ answers: 2, comment }) };
        set((s) => ({
          chats: {
            ...s.chats,
            [requestId]: {
              ...chat,
              walkUpdates: [...(chat.walkUpdates ?? []), w],
              messages: [...chat.messages, { id: newId('msg'), from: 'sitter', kind: 'walkUpdate', walkIndex: w.index, createdAt: now }],
            },
          },
        }));
        return { ok: true };
      },

      resetAll: () => {
        get().photos.forEach((ph) => deletePhotoFile(ph.uri));
        Object.values(get().directChats).forEach((c) => c.messages.forEach((m) => m.file && deletePhotoFile(m.file.uri)));
        const ownerPhoto = get().owner?.photoUri;
        if (ownerPhoto) deletePhotoFile(ownerPhoto);
        set({ ...initial, wallet: undefined, clientNotes: undefined, clientInvitedAt: undefined, ownerInvites: undefined, myShowcase: undefined, clubWatch: undefined, chats: {}, favoriteSitterIds: [], directChats: {}, role: undefined, owner: undefined, mySitter: undefined, personal: undefined, authPending: undefined, profileFor: undefined, introSeen: false, sync: undefined });
      },

      setSync: (sync) => set({ sync }),
      loadAccount: (account) => set({ ...account, profileFor: account.sync?.uid, requests: [], chats: {}, directChats: {}, authPending: undefined, clientNotes: undefined, clientInvitedAt: undefined, ownerInvites: undefined, myShowcase: undefined, clubWatch: undefined }),
      setRemoteSitters: (remoteSitters, booked, loads) =>
        set((s) => ({ remoteSitters, remoteBooked: booked ?? s.remoteBooked, remoteLoads: loads ?? s.remoteLoads })),
      setRemoteRequests: (requests) => set({ requests }),
      setWallet: (wallet) => set({ wallet }),
      setClientNote: (ownerId, note) =>
        set((s) => {
          const notes = { ...s.clientNotes };
          if (note) notes[ownerId] = note;
          else delete notes[ownerId];
          return { clientNotes: notes };
        }),
      setClientData: ({ notes, invitedAt }) => set((s) => ({ clientNotes: notes ?? s.clientNotes, clientInvitedAt: invitedAt ?? s.clientInvitedAt })),
      setOwnerInvites: (ownerInvites) => set({ ownerInvites }),
      setMyShowcase: (myShowcase) => set({ myShowcase }),
      setRemoteChats: (list) =>
        set((s) => ({
          chats: {
            ...Object.fromEntries(Object.entries(s.chats).filter(([, c]) => !c.remote)),
            ...Object.fromEntries(list.map((c) => [c.requestId, c])),
          },
        })),
      setClubWatch: (clubWatch) => set({ clubWatch }),
      setClubDemo: (member) =>
        set((s) => (s.owner ? { owner: { ...s.owner, ownerClub: member, clubUntil: member ? new Date(Date.now() + 365 * 86_400_000).toISOString() : undefined } } : s)),
      setContractDraft: (requestId, draft) => set((s) => ({ contractDrafts: { ...(s.contractDrafts ?? {}), [requestId]: draft } })),
      dismissAlert: (key) => set((s) => ({ dismissedAlerts: [...(s.dismissedAlerts ?? []).slice(-199), key] })),
      setLikeActivity: (likeActivity) => set({ likeActivity }),
      markLikesSeen: () => set((s) => ({ likesSeenAt: s.likeActivity?.[0]?.createdAt ?? new Date().toISOString() })),
      refreshPhotoUris: (byPath) =>
        set((s) => ({ photos: s.photos.map((p) => (p.remotePath && byPath[p.remotePath] ? { ...p, uri: byPath[p.remotePath] } : p)) })),
      forgetAccount: () =>
        set((s) => ({ ...initial, language: s.language, introSeen: s.introSeen, role: undefined, owner: undefined, mySitter: undefined, personal: undefined, authPending: undefined, profileFor: undefined, sync: undefined, wallet: undefined, likeActivity: undefined, likesSeenAt: undefined, dismissedAlerts: undefined, clientNotes: undefined, clientInvitedAt: undefined, ownerInvites: undefined, myShowcase: undefined, clubWatch: undefined, contractDrafts: undefined })),
    }),
    {
      name: STORE_KEY,
      version: 9,
      // v2 adds mission chats; v3 gives existing owners a personal handle; v4 the same for sitters; v5 favourites;
      // v6 direct messages; v7 capitalised usernames; v8 Supabase account sync; v9 only server requests with a real project.
      migrate: (persisted) => {
        const state = { chats: {}, favoriteSitterIds: [], directChats: {}, ...(persisted as object) } as unknown as State & Actions;
        if (state.mySitter && !state.mySitter.handle) {
          state.mySitter = { ...state.mySitter, handle: uniqueHandle(state.mySitter.firstName, takenHandles(state)) };
        }
        if (state.owner && !state.owner.handle) {
          state.owner = { ...state.owner, handle: uniqueHandle(state.owner.firstName, takenHandles(state)) };
        }
        // v7: usernames start with a capital ("julie41" → "Julie41"), the name shown on the profile.
        const cap = (h: string) => h.charAt(0).toUpperCase() + h.slice(1);
        if (state.owner) state.owner = { ...state.owner, handle: cap(state.owner.handle) };
        if (state.mySitter) state.mySitter = { ...state.mySitter, handle: cap(state.mySitter.handle) };
        return state;
      },
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);

/**
 * All sitters visible in search: the Pet Sitters registered on 4PetsGo (Supabase) and the member's own sitter
 * profile. The demo sitters only appear in the demo (development, preview build, or no Supabase project).
 */
export function allSitters(mySitter?: SitterProfile, remote: SitterProfile[] = useAppStore.getState().remoteSitters): SitterProfile[] {
  const base = SHOW_DEMO_SITTERS ? [...DEMO_SITTERS, ...remote] : remote;
  const others = mySitter ? base.filter((s) => s.id !== mySitter.id) : base;
  const { requests, remoteBooked, remoteLoads } = useAppStore.getState();
  // Mission days (server + this device's locked requests): a sitter busy on the chosen dates is not shown.
  // What each day holds (agenda Pro capacity): the server's loads plus this device's own locked requests.
  const loads = mergeLoads(remoteLoads ?? {}, loadsFromRequests(requests));
  return withBookings(mySitter ? [...others, mySitter] : others, bookedDaysBySitter(requests, remoteBooked)).map((s) =>
    loads[s.id] ? { ...s, dayLoads: loads[s.id] } : s,
  );
}

export function findSitter(id: string, mySitter?: SitterProfile): SitterProfile | undefined {
  return allSitters(mySitter).find((s) => s.id === id);
}

/** True once persisted state has been rehydrated (avoids flashing the onboarding). */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    (cb) => useAppStore.persist.onFinishHydration(cb),
    () => useAppStore.persist.hasHydrated(),
    () => false,
  );
}

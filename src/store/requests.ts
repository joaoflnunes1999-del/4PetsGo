/**
 * Requests and negotiation, on the server when the member is signed in (phase 2, block 2), on this device
 * otherwise (demo, E2E). Screens call these functions and never care where the request lives.
 */
import type { OfferParty, ServiceType } from '@/domain/types';
import type { NegotiationAction } from '@/features/booking/negotiation';
import type { ExtraPrices, RequestExtra } from '@/features/extras/extras';
import { isUuid } from '@/features/sync/rows';
import { cancelBookingRequestRemote, createBookingRequest, respondToOfferRemote } from '@/lib/remote';
import { isSupabaseConfigured } from '@/lib/supabase';

import { datesCovered, isAvailableOn } from '@/features/sitters/ranking';

import { pushNow, refreshRequests, refreshSitters, syncAccount } from './accountSync';
import { findSitter, useAppStore, type Result } from './useAppStore';

const linked = () => isSupabaseConfigured && !!useAppStore.getState().sync?.uid;

/**
 * With a real project, a request must never stay on one device only (founder's bug report, 02/12/2026: the
 * Pet Sitter received nothing). The account link is awaited first; without it the member gets a clear message.
 */
async function ensureLinked(): Promise<boolean> {
  if (linked()) return true;
  await syncAccount();
  return linked();
}
const NOT_LINKED = 'Connexion à votre compte en cours. Réessayez dans un instant.';
const SITTER_BUSY = 'Ce Pet Sitter n’est pas disponible à ces dates (vacances ou mission). Choisissez d’autres dates.';

export async function sendRequestAny(input: {
  petIds: string[];
  service: ServiceType;
  startDate: string;
  days: number;
  initialPrices: Record<string, number>;
  floorCents: number;
  /** The Owner's own proposal, if typed (otherwise each Pet Sitter's usual price, at least the minimum). */
  proposedCents?: number;
  note?: string;
  /** « Ma vitrine » extras asked for, the Owner's price for each, and those each Pet Sitter receives. */
  extras?: RequestExtra[];
  extraPrices?: ExtraPrices;
  extrasBySitter?: Record<string, RequestExtra[]>;
  /** « Nuit d'essai » (boarding): the night and the Owner's price (0 = free). */
  trialDate?: string;
  trialCents?: number;
}): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  if (!isSupabaseConfigured) return useAppStore.getState().sendRequest(input);
  if (!(await ensureLinked())) return { ok: false, error: NOT_LINKED };
  // The pets must exist on the server before the request names them; the sitters' agendas are read again (holidays
  // set since the search was opened: founder's bug, 02/12/2026). The server refuses them anyway.
  await Promise.all([pushNow(), refreshSitters()]);
  const dates = datesCovered(input.startDate, input.service === 'dogWalking' ? 1 : input.days);
  const { mySitter } = useAppStore.getState();
  const busy = Object.keys(input.initialPrices).filter((id) => {
    const s = findSitter(id, mySitter);
    return s && !isAvailableOn(s, dates, { service: input.service, units: input.service === 'dogWalking' ? input.days : 1 });
  });
  if (busy.length) return { ok: false, error: SITTER_BUSY };
  const { sync } = useAppStore.getState();
  const petIds = input.petIds.map((id) => (isUuid(id) ? id : sync?.remoteIds[id])).filter((id): id is string => !!id);
  if (petIds.length !== input.petIds.length) return { ok: false, error: 'Vos animaux sont encore en cours d’enregistrement. Réessayez dans un instant.' };
  const res = await createBookingRequest({
    petIds,
    service: input.service,
    startDate: input.startDate,
    days: input.days,
    sitterIds: Object.keys(input.initialPrices),
    proposedCents: input.proposedCents,
    note: input.note,
    extras: input.extras,
    extraPrices: input.extraPrices,
    trialDate: input.trialDate,
    trialCents: input.trialCents,
  });
  if (!res.ok) return res;
  await refreshRequests();
  return { ok: true, id: res.value };
}

export async function respondAny(args: { requestId: string; sitterId: string; party: OfferParty; action: NegotiationAction; floorCents: number }): Promise<Result> {
  const req = useAppStore.getState().requests.find((r) => r.id === args.requestId);
  if (!isSupabaseConfigured) return useAppStore.getState().respondToOffer(args);
  if (!req?.remote || !(await ensureLinked())) return { ok: false, error: NOT_LINKED };
  const a = args.action;
  const res = await respondToOfferRemote({
    requestId: args.requestId,
    sitterId: args.sitterId,
    action: a.type,
    priceCents: a.type === 'counter' ? a.priceCents : undefined,
    message: a.type === 'counter' ? a.message : undefined,
    extraPrices: a.type === 'counter' ? a.extraPrices : undefined,
    trialCents: a.type === 'counter' ? a.trialCents : undefined,
  });
  await refreshRequests();
  return res.ok ? { ok: true } : res;
}

export async function cancelAny(requestId: string): Promise<Result> {
  const req = useAppStore.getState().requests.find((r) => r.id === requestId);
  if (!isSupabaseConfigured) return useAppStore.getState().cancel(requestId);
  if (!req?.remote || !(await ensureLinked())) return { ok: false, error: NOT_LINKED };
  const res = await cancelBookingRequestRemote(requestId);
  await refreshRequests();
  return res.ok ? { ok: true } : res;
}

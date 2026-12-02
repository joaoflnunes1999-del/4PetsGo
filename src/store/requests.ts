/**
 * Requests and negotiation, on the server when the member is signed in (phase 2, block 2), on this device
 * otherwise (demo, E2E). Screens call these functions and never care where the request lives.
 */
import type { OfferParty, ServiceType } from '@/domain/types';
import type { NegotiationAction } from '@/features/booking/negotiation';
import { isUuid } from '@/features/sync/rows';
import { cancelBookingRequestRemote, createBookingRequest, respondToOfferRemote } from '@/lib/remote';
import { isSupabaseConfigured } from '@/lib/supabase';

import { pushNow, refreshRequests } from './accountSync';
import { useAppStore, type Result } from './useAppStore';

const linked = () => isSupabaseConfigured && !!useAppStore.getState().sync?.uid;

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
}): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  if (!linked()) return useAppStore.getState().sendRequest(input);
  // The pets must exist on the server before the request names them.
  await pushNow();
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
  });
  if (!res.ok) return res;
  await refreshRequests();
  return { ok: true, id: res.value };
}

export async function respondAny(args: { requestId: string; sitterId: string; party: OfferParty; action: NegotiationAction; floorCents: number }): Promise<Result> {
  const req = useAppStore.getState().requests.find((r) => r.id === args.requestId);
  if (!linked() || !req?.remote) return useAppStore.getState().respondToOffer(args);
  const a = args.action;
  const res = await respondToOfferRemote({
    requestId: args.requestId,
    sitterId: args.sitterId,
    action: a.type,
    priceCents: a.type === 'counter' ? a.priceCents : undefined,
    message: a.type === 'counter' ? a.message : undefined,
  });
  await refreshRequests();
  return res.ok ? { ok: true } : res;
}

export async function cancelAny(requestId: string): Promise<Result> {
  const req = useAppStore.getState().requests.find((r) => r.id === requestId);
  if (!linked() || !req?.remote) return useAppStore.getState().cancel(requestId);
  const res = await cancelBookingRequestRemote(requestId);
  await refreshRequests();
  return res.ok ? { ok: true } : res;
}

/**
 * The sign-up form travels with the account (bug of 03/12/2026: a Pet Sitter signed up on her phone, confirmed her
 * address from the Hotmail app, which opened the link in its own browser, and signed in there: the form had stayed
 * in the first browser, so the account had no profile and the form came back empty). The profile is now sent with
 * `signUp` in the account's metadata; the first sign-in without a profile on the server creates it from there, on
 * any browser or device, then the copy is removed. Never the password; no photo (it stays on the first device).
 * Pure and tested.
 */
import type { OwnerLocation, PersonalDetails, SitterProfile } from '@/domain/types';
import type { MemberAddress } from '@/features/address/memberAddress';

export const PENDING_KEY = 'pending_signup';
const MAX_BYTES = 12_000;

export type PendingSignup =
  | { v: 1; role: 'owner'; owner: { firstName: string; handle?: string; cityId: string; location?: OwnerLocation }; personal?: PersonalDetails; address?: MemberAddress }
  | { v: 1; role: 'sitter'; sitter: Omit<SitterProfile, 'photoUri'>; personal?: PersonalDetails; address?: MemberAddress };

/** What goes into the account's metadata (undefined when too big: the device copy still works as before). */
export function pendingMetadata(p: PendingSignup): Record<string, unknown> | undefined {
  const clean = p.role === 'sitter' ? { ...p, sitter: { ...p.sitter, photoUri: undefined } } : p;
  const json = JSON.stringify(clean);
  return json.length <= MAX_BYTES ? { [PENDING_KEY]: JSON.parse(json) } : undefined;
}

/** The sign-up saved in the account's metadata, if any and well-formed. */
export function pendingFromMetadata(meta: Record<string, unknown> | null | undefined): PendingSignup | undefined {
  const p = meta?.[PENDING_KEY] as Partial<PendingSignup> & Record<string, unknown> | undefined;
  if (!p || p.v !== 1) return undefined;
  if (p.role === 'owner') {
    const o = p.owner as { firstName?: unknown; cityId?: unknown } | undefined;
    return typeof o?.firstName === 'string' && typeof o.cityId === 'string' ? (p as PendingSignup) : undefined;
  }
  if (p.role === 'sitter') {
    const s = p.sitter as Partial<SitterProfile> | undefined;
    const ok = typeof s?.firstName === 'string' && typeof s.cityId === 'string' && !!s.location && Array.isArray(s.services) && Array.isArray(s.acceptedSizes);
    return ok ? (p as PendingSignup) : undefined;
  }
  return undefined;
}

/**
 * The official registers behind the badge « Professionnel vérifié » (29/12/2026), through the Edge Function
 * verify-business: `lookupBusiness` during the sign-up (no account yet), `verifyBusiness` once signed in.
 */
import type { BusinessCountry } from '@/features/business/business';
import { supabase } from './supabase';

export type Lookup =
  | { kind: 'found'; active: boolean; name: string; city: string }
  | { kind: 'notFound' }
  | { kind: 'unavailable' }
  | { kind: 'offline' }; // no Supabase project (demo, E2E): checked after the sign-up

export type BusinessFailure = 'NOT_FOUND' | 'INACTIVE' | 'NAME_MISMATCH' | 'BUSINESS_TAKEN';
export type Verification = { verified: boolean; failure: BusinessFailure | null; name: string; city: string } | { unavailable: true };

async function call<T>(body: Record<string, unknown>): Promise<T | undefined> {
  if (!supabase) return undefined;
  const { data, error } = await supabase.functions.invoke('verify-business', { body });
  if (error) {
    console.warn('verify-business', error.message);
    return undefined;
  }
  return data as T;
}

export async function lookupBusiness(country: BusinessCountry, number: string): Promise<Lookup> {
  if (!supabase) return { kind: 'offline' };
  const data = await call<{ found: boolean; active?: boolean; name?: string; city?: string }>({ action: 'lookup', country, number });
  if (!data) return { kind: 'unavailable' };
  return data.found ? { kind: 'found', active: !!data.active, name: data.name ?? '', city: data.city ?? '' } : { kind: 'notFound' };
}

export async function verifyBusiness(country: BusinessCountry, number: string): Promise<Verification> {
  const data = await call<{ verified: boolean; failure: BusinessFailure | null; name: string; city: string }>({ action: 'verify', country, number });
  return data ?? { unavailable: true };
}

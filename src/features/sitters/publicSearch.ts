import type { GeoPoint, ServiceType, SitterProfile } from '@/domain/types';
import { distanceKm } from '@/features/sitters/geo';

/**
 * Visitors' search (founder's decision of 10/12/2026): the site's form (service + postal code) opens the Pet Sitters
 * near that place without an account: first name, photo, town, rating, reviews and the Pro badge. Never the level,
 * Paw Points, exact position or prices. Pure and tested.
 */

export const PUBLIC_RADIUS_KM = 30;

export type PublicSitterCard = {
  id: string;
  firstName: string;
  photoUri?: string;
  avatarSeed: number;
  town?: string;
  cityId: string;
  rating?: number;
  reviewCount: number;
  pro: boolean;
  distanceKm: number;
  services: ServiceType[];
  review?: { comment: string; rating?: number; at: string };
};

export type PublicSitterRow = {
  id: string;
  first_name: string;
  avatar_path: string | null;
  town: string | null;
  city_id: string;
  country: string;
  rating: number | string | null;
  review_count: number;
  pro: boolean;
  distance_km: number;
  services: string[];
  review_comment: string | null;
  review_rating: number | string | null;
  review_at: string | null;
};

const SERVICES: readonly ServiceType[] = ['boarding', 'homeVisits', 'dogWalking'];

/** The `service` of the site's form, or nothing for an unknown value. */
export function serviceParam(raw: unknown): ServiceType | undefined {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return SERVICES.find((s) => s === v);
}

/** The `cp` of the site's form, digits and letters only (the format is checked by parsePostalCode). */
export function postalParam(raw: unknown): string {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return typeof v === 'string' ? v.replace(/[^0-9A-Za-z-]/g, '').slice(0, 10) : '';
}

const num = (v: number | string | null | undefined): number | undefined => (v == null || v === '' ? undefined : Number(v));
const seedOf = (id: string) => [...id].reduce((a, c) => a + c.charCodeAt(0), 0);

/** A row of public.public_sitter_cards → a card (photo URL signed by the caller). */
export function cardFromRow(r: PublicSitterRow, photoUri?: string): PublicSitterCard {
  const services = r.services.map(serviceParam).filter((s): s is ServiceType => !!s);
  return {
    id: r.id,
    firstName: r.first_name,
    photoUri,
    avatarSeed: seedOf(r.id),
    town: r.town ?? undefined,
    cityId: r.city_id,
    rating: num(r.rating),
    reviewCount: r.review_count ?? 0,
    pro: r.pro,
    distanceKm: r.distance_km,
    services,
    review: r.review_comment && r.review_at ? { comment: r.review_comment, rating: num(r.review_rating), at: r.review_at } : undefined,
  };
}

/** Demo and E2E (no Supabase project): the same cards from the local Pet Sitters, by the server's rules. */
export function demoCards(sitters: SitterProfile[], at: GeoPoint, service: ServiceType | undefined, now: Date): PublicSitterCard[] {
  return sitters
    .map((s) => ({ s, km: distanceKm(at, s.location) }))
    .filter(({ s, km }) => km <= PUBLIC_RADIUS_KM && (!service || s.services.some((x) => x.type === service)))
    .sort((a, b) => a.km - b.km)
    .slice(0, 30)
    .map(({ s, km }) => ({
      id: s.id,
      firstName: s.firstName,
      photoUri: s.photoUri,
      avatarSeed: s.avatarSeed,
      town: s.town,
      cityId: s.cityId,
      rating: s.rating,
      reviewCount: s.reviewCount,
      pro: !!s.proUntil && new Date(s.proUntil) > now,
      distanceKm: Math.max(1, Math.round(km)),
      services: s.services.map((x) => x.type),
    }));
}

/** Where a signed-in member goes from the visitors' page: their own search, with the same place and service. */
export function memberSearchHref(cp: string, service: ServiceType | undefined): string {
  const q = [cp ? `cp=${encodeURIComponent(cp)}` : '', service ? `service=${service}` : ''].filter(Boolean).join('&');
  return q ? `/search?${q}` : '/search';
}

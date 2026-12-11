import type { BookingRequest, Country, GeoPoint, PetProfile, ServiceType, SitterProfile } from '@/domain/types';
import { levelFor } from '@/features/levels/levels';
import { kmFeeCents, listedPriceCents, minimumPriceCents, quote, sizeCategoryFor, type Quote } from '@/features/pricing/pricing';
import { getBreed } from '@/features/pets/breeds';
import { distanceKm } from '@/features/sitters/geo';
import { threadKmFee } from '@/features/booking/negotiation';

/** Glue between profiles and the pure pricing engine, used by search, request and negotiation screens. */
/** Size of each pet: weight, else breed typical size (PRD: minimum = size grid × days). */
export function petSizes(pets: PetProfile[]) {
  return pets.map((p) => sizeCategoryFor(p.species, p.weightKg, getBreed(p.breedId).typicalSize));
}

export function floorFor(args: { service: ServiceType; country: Country; pets: PetProfile[]; days: number }) {
  return minimumPriceCents({ service: args.service, country: args.country, sizes: petSizes(args.pets), days: args.days });
}

export function sitterListedPrice(args: { sitter: SitterProfile; service: ServiceType; country: Country; pets: PetProfile[]; days: number }) {
  const svc = args.sitter.services.find((s) => s.type === args.service);
  if (!svc) return undefined;
  return listedPriceCents({ service: svc, country: args.country, sizes: petSizes(args.pets), days: args.days });
}

/** Visits and walks: km fee for the round trip, once per day of visits or per walk (days = number of walks).
 *  An estimate before the request; the server fixes the real one per Pet Sitter (thread.kmFeeCents). */
export function travelFee(args: { service: ServiceType; country: Country; origin: GeoPoint; sitter: SitterProfile; days: number }) {
  if (args.service !== 'dogWalking' && args.service !== 'homeVisits') return 0;
  return kmFeeCents(distanceKm(args.origin, args.sitter.location), args.country, args.days);
}

export function quoteFor(args: {
  request: Pick<BookingRequest, 'service' | 'country' | 'days' | 'threads' | 'remote'>;
  sitter: SitterProfile;
  priceCents: number;
  origin: GeoPoint;
  /** Owner Club member: 1 % fee. */
  ownerClub?: boolean;
}): Quote {
  return quote({
    servicePriceCents: args.priceCents,
    // A request on the server: the fee it fixed for this Pet Sitter; on the device (demo): the estimate.
    kmFeeCents: args.request.remote
      ? threadKmFee(args.request, args.sitter.id)
      : travelFee({ ...args.request, origin: args.origin, sitter: args.sitter }),
    level: levelFor(args.sitter.pawPoints).id,
    country: args.request.country,
    ownerClub: args.ownerClub,
  });
}

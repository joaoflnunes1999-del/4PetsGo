/**
 * Booking requests from the server (phase 2, block 2): the rows of booking_requests, negotiation_threads, offers
 * and request_pets become the app's BookingRequest, so every screen (Missions, Demandes, negotiation) works the
 * same for the Owner and the Pet Sitter, on the iPhone and on the web (pure, tested).
 */
import type { BookingRequest, Offer, Species } from '@/domain/types';
import { cleanExtras, type ExtraPrices } from '@/features/extras/extras';

export type RequestRow = {
  id: string;
  owner_id: string;
  service: BookingRequest['service'];
  start_date: string;
  days: number;
  country: BookingRequest['country'];
  currency: BookingRequest['currency'];
  floor_cents: number;
  note: string | null;
  status: BookingRequest['status'];
  locked_sitter_id: string | null;
  locked_offer_id: string | null;
  locked_at: string | null;
  created_at: string;
  extras?: unknown;
  trial_date?: string | null;
};
export type ThreadRow = {
  request_id: string;
  sitter_id: string;
  status: BookingRequest['threads'][number]['status'];
  extras?: unknown;
  km_fee_cents?: number;
};
export type OfferRow = {
  id: string;
  seq: number;
  request_id: string;
  sitter_id: string;
  by_party: Offer['by'];
  price_cents: number;
  message: string | null;
  created_at: string;
  expires_at: string;
  status: Offer['status'];
  extra_prices?: Record<string, number> | null;
  trial_cents?: number | null;
};
export type RequestPetRow = { request_id: string; pet_id: string };
export type PetSummaryRow = { id: string; name: string; species: Species; breed_id: string; weight_kg: number | string | null };
export type OwnerRow = { id: string; first_name: string; handle: string | null; club_until?: string | null };
export type MissionRefRow = {
  request_id: string;
  cancelled_by: 'owner' | 'sitter' | null;
  cancelled_at: string | null;
  closed_by_account?: 'owner' | 'sitter' | null;
  ended_at?: string | null;
};

export function requestsFromRows(input: {
  requests: RequestRow[];
  threads: ThreadRow[];
  offers: OfferRow[];
  requestPets: RequestPetRow[];
  pets: PetSummaryRow[];
  owners: OwnerRow[];
  missions?: MissionRefRow[];
}): BookingRequest[] {
  const petById = new Map(input.pets.map((p) => [p.id, p]));
  const ownerById = new Map(input.owners.map((o) => [o.id, o]));
  const missionByRequest = new Map((input.missions ?? []).map((m) => [m.request_id, m]));
  return input.requests
    .map((r): BookingRequest => {
      const petIds = input.requestPets.filter((x) => x.request_id === r.id).map((x) => x.pet_id);
      const owner = ownerById.get(r.owner_id);
      const mission = missionByRequest.get(r.id);
      return {
        id: r.id,
        ownerId: r.owner_id,
        petIds,
        service: r.service,
        startDate: r.start_date,
        days: r.days,
        country: r.country,
        currency: r.currency,
        note: r.note ?? undefined,
        createdAt: r.created_at,
        status: r.status,
        lockedSitterId: r.locked_sitter_id ?? undefined,
        lockedOfferId: r.locked_offer_id ?? undefined,
        lockedAt: r.locked_at ?? undefined,
        threads: input.threads
          .filter((t) => t.request_id === r.id)
          .map((t) => ({
            sitterId: t.sitter_id,
            status: t.status,
            ...(cleanExtras(t.extras).length ? { extras: cleanExtras(t.extras) } : {}),
            ...(t.km_fee_cents ? { kmFeeCents: t.km_fee_cents } : {}),
            offers: input.offers
              .filter((o) => o.request_id === r.id && o.sitter_id === t.sitter_id)
              .sort((a, b) => a.seq - b.seq)
              .map((o) => ({
                id: o.id,
                by: o.by_party,
                priceCents: o.price_cents,
                message: o.message ?? undefined,
                createdAt: o.created_at,
                expiresAt: o.expires_at,
                status: o.status,
                ...(o.extra_prices && Object.keys(o.extra_prices).length ? { extraPrices: o.extra_prices as ExtraPrices } : {}),
                ...(typeof o.trial_cents === 'number' ? { trialCents: o.trial_cents } : {}),
              })),
          })),
        ...(cleanExtras(r.extras).length ? { extras: cleanExtras(r.extras) } : {}),
        ...(r.trial_date ? { trialDate: r.trial_date } : {}),
        remote: true,
        floorCents: r.floor_cents,
        ownerName: owner ? owner.handle || owner.first_name : undefined,
        ...(owner?.club_until && Date.parse(owner.club_until) > Date.now() ? { ownerClub: true } : {}),
        petSummaries: petIds
          .map((id) => petById.get(id))
          .filter((p): p is PetSummaryRow => !!p)
          .map((p) => ({ id: p.id, name: p.name, species: p.species, breedId: p.breed_id, weightKg: p.weight_kg === null ? undefined : Number(p.weight_kg) })),
        ...(mission?.ended_at ? { missionEndedAt: mission.ended_at } : {}),
        cancelledBy: mission?.cancelled_by ?? undefined,
        cancelledAt: mission?.cancelled_at ?? undefined,
        closedByAccount: mission?.closed_by_account ?? undefined,
        closedAt: mission?.closed_by_account ? (mission.cancelled_at ?? mission.ended_at ?? undefined) : undefined,
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Server error codes (RAISE EXCEPTION 'CODE') → what the member reads. */
export const SERVER_ERROR_MESSAGES: Record<string, string> = {
  REQUEST_LOCKED: 'Cette mission a déjà été acceptée par un autre Pet Sitter.',
  REQUEST_CLOSED: 'Cette demande n’est plus active.',
  THREAD_CLOSED: 'Cette négociation est terminée.',
  NOT_YOUR_TURN: 'Vous attendez la réponse de l’autre partie.',
  MAX_ROUNDS: 'Vous avez atteint le nombre maximum de 3 propositions.',
  BELOW_MINIMUM: 'Le prix ne peut pas être inférieur au prix minimum de 4PetsGo.',
  INVALID_PRICE: 'Montant invalide.',
  UNKNOWN_SITTER: 'Pet Sitter introuvable pour cette demande.',
  EXTRA_BELOW_MINIMUM: 'Chaque extra a un prix d’au moins 1 par unité.',
  INVALID_EXTRAS: 'Extra invalide.',
  TRIAL_BOARDING_ONLY: 'La nuit d’essai existe seulement pour la garde.',
  INVALID_TRIAL_DATE: 'La nuit d’essai a lieu entre 2 et 14 jours avant la garde.',
  INVALID_TRIAL: 'Prix de la nuit d’essai invalide.',
  NO_TRIAL: 'Cette demande n’a pas de nuit d’essai.',
  TRIAL_NOT_YET: 'Possible après la nuit d’essai.',
  TRIAL_REPORT_SENT: 'Le bilan de la nuit d’essai a déjà été envoyé.',
  TRIAL_DATE_PASSED: 'La date de la nuit d’essai est passée : le paiement n’est plus possible. Annulez et envoyez une nouvelle demande.',
  SHOWCASE_FULL: 'Votre vitrine compte déjà 12 photos.',
  STORIES_FULL: 'Vous avez déjà 10 stories en ligne. Attendez qu’une story expire.',
  STORIES_PRO_ONLY: 'Les stories sont réservées aux Pet Sitters Plus.',
  CONTACT_NOT_ALLOWED: 'Pour votre sécurité, les e-mails et numéros de téléphone ne sont pas autorisés dans les commentaires.',
  CAPTION_CONTACT_NOT_ALLOWED: 'Pour votre sécurité, les e-mails et numéros de téléphone ne sont pas autorisés dans la description.',
  CLUB_REQUIRED: 'Les commentaires sont réservés aux membres de l’Owner Club.',
  SITTER_SERVICE_UNAVAILABLE: 'Ce Pet Sitter ne propose pas ce service.',
  SITTER_UNAVAILABLE_DATES: 'Ce Pet Sitter n’est pas disponible à ces dates (vacances ou mission). Choisissez d’autres dates.',
  SITTER_SPECIES_NOT_ACCEPTED: 'Ce Pet Sitter n’accepte pas l’un de vos animaux. Choisissez un autre Pet Sitter.',
  INVALID_SITTERS: 'Choisissez entre 1 et 10 Pet Sitters (pas vous-même).',
  INVALID_DATE: 'La date de début est passée.',
  INVALID_DAYS: 'Durée invalide (1 à 30 jours).',
  NO_PETS: 'Choisissez au moins un animal.',
  INVALID_PETS: 'La promenade concerne uniquement les chiens.',
  FORBIDDEN: 'Cette action n’est pas autorisée pour votre compte.',
  NOT_AUTHENTICATED: 'Connectez-vous pour continuer.',
  RATE_LIMITED: 'Trop de requêtes. Réessayez dans un instant.',
  TICKET_CLOSED: 'Ce signalement est traité. Pour un nouveau problème, envoyez un autre signalement.',
  TEXT_REQUIRED: 'Écrivez quelques mots.',
  INVALID_STATUS: 'Cette action n’est plus possible à cette étape de la mission.',
  EARLY_REASON_REQUIRED: 'Indiquez pourquoi la mission se termine plus tôt.',
  ADMIN_REQUIRED: 'Cet espace est réservé au compte administrateur de 4PetsGo.',
  MFA_REQUIRED: 'Saisissez d’abord le code de votre application d’authentification.',
  MEMBER_NOT_FOUND: 'Aucun membre avec cette adresse e-mail.',
  INVALID_DURATION: 'Choisissez une durée : 1, 3, 6, 9 mois ou 1 an.',
  GIFT_NOT_FOUND: 'Cette offre a déjà été annulée.',
  EMAIL_FAILED: 'L’e-mail n’a pas pu être envoyé. Vérifiez la clé Resend.',
  NO_CODES_FOR_SERVICE: 'Les visites et les promenades n’ont pas de codes : le Pet Sitter commence et termine la mission dans le chat.',
  CODES_REQUIRED: 'Une garde commence et se termine avec les codes de remise.',
  NOT_STARTED_YET: 'La mission commence le premier jour prévu.',
  END_ALREADY_REQUESTED: 'La fin de la mission est déjà indiquée.',
  END_NOT_REQUESTED: 'Le Pet Sitter n’a pas encore terminé la mission.',
  NO_PICKUP_CODE: 'Le Pet Sitter n’a pas encore généré le code de fin de mission.',
  ALREADY_SENT: 'Le First Night Update a déjà été envoyé.',
  NOT_STARTED: 'Le First Night Update arrive après la remise de l’animal.',
  WALK_ALREADY_SENT: 'Le Walk Update de cette promenade a déjà été envoyé.',
  NOT_DURING_WALK: 'Le Walk Update s’envoie pendant la promenade.',
  INVALID_WALK: 'Cette promenade n’existe pas.',
  WALKS_ONLY: 'Le Walk Update s’envoie pendant la promenade.',
  ALREADY_REVIEWED: 'Vous avez déjà donné votre avis.',
  NOT_COMPLETED: 'La mission n’est pas terminée.',
  PAYMENT_REQUIRED: 'La mission est confirmée par le paiement.',
  ADDRESS_REQUIRED: 'Ajoutez votre adresse dans votre profil : l’autre partie la reçoit quand la mission est confirmée.',
  SITTER_ADDRESS_MISSING: 'Le Pet Sitter n’a pas encore indiqué son adresse. Réessayez plus tard ou choisissez un autre Pet Sitter.',
  PROFESSIONAL_ONLY: 'Réservé aux Pet Sitters professionnels.',
  DOCUMENT_EXPIRED: 'Ce justificatif n’est plus valable.',
  CARE_SHEET_UNSIGNED: 'Signez d’abord la fiche de soins de votre animal (son profil › Soins).',
  CARE_SHEET_MISSING: 'Remplissez d’abord la fiche de soins.',
  CARE_FILES_FULL: '5 documents au plus.',
  INVALID_ATTESTATION: 'La fiche de soins n’a pas pu être signée. Réessayez.',
  PAYMENT_TOO_EARLY: 'Le paiement s’ouvre 85 jours avant la fin de la mission.',
  ALREADY_PAID: 'Cette mission est déjà payée.',
  TIP_WINDOW_CLOSED: 'Le pourboire se donne dans les 14 jours après la fin de la mission.',
  TIP_ALREADY_SENT: 'Vous avez déjà laissé un pourboire pour cette mission.',
  TIP_AMOUNT_INVALID: 'Choisissez un pourboire entre 2 et 100.',
  TIP_SITTER_GONE: 'Ce Pet Sitter a supprimé son compte.',
  NOT_PAID: 'Cette mission n’a pas été payée.',
  SITTERS_ONLY: 'Réservé aux Pet Sitters.',
  COUNTRY_NOT_SERVED: 'Les paiements ne sont pas encore disponibles dans votre pays.',
  TAX_INFO_REQUIRED: 'Indiquez d’abord votre numéro fiscal.',
  COUNTRY_NOT_OPEN: 'Pour l’instant, 4PetsGo est disponible dans l’Union européenne, en Suisse et au Liechtenstein.',
  SITTER_MIN_NOTICE: 'Ce Pet Sitter demande un délai plus long avant le début de la mission. Choisissez des dates plus tardives.',
  SITTER_DAY_OFF: 'Ce Pet Sitter ne travaille pas l’un de ces jours. Choisissez d’autres dates.',
  ALREADY_PRO: 'Vous êtes déjà 4PetsGo Plus.',
  NO_SUBSCRIPTION: 'Aucun abonnement 4PetsGo Plus sur ce compte.',
  PRO_REQUIRED: 'Disponible avec 4PetsGo Plus.',
  NOT_A_CLIENT: 'Vous pourrez inviter ce client une fois une mission terminée avec lui.',
  INVITE_TOO_SOON: 'Vous avez déjà invité ce client ce mois-ci.',
  INVALID_CRITERIA: 'Notez chaque critère.',
  INVALID_PHOTO: 'Photo invalide.',
  APP_OUTDATED: 'Une nouvelle version de 4PetsGo est disponible. Rechargez la page.',
  ACCOUNT_DELETED: 'Ce compte a été supprimé.',
};

export function serverErrorMessage(error: { message?: string; code?: string } | null | undefined): string {
  const text = `${error?.message ?? ''}`;
  const code = Object.keys(SERVER_ERROR_MESSAGES).find((c) => text.includes(c));
  return code ? SERVER_ERROR_MESSAGES[code] : 'Le service est momentanément indisponible. Réessayez dans un instant.';
}

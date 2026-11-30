import type { SitterProfile } from '@/domain/types';
import type { MissionChat } from '@/features/chat/types';

import { REVIEW_PUBLISH_DAYS } from './criteria';

/** A published Owner → Pet Sitter review, as shown on the sitter's profile. */
export type PublicReview = { id: string; author: string; rating: number; comment?: string; createdAt: string };

const AUTHORS = ['Claire M.', 'Thomas B.', 'Sophie L.', 'Julien R.', 'Camille D.', 'Nicolas P.', 'Laura G.', 'Antoine F.', 'Manon V.', 'Lucas T.', 'Chloé S.', 'Hugo C.'];
const COMMENTS = [
  'Super expérience ! Nous avons reçu des photos tous les jours et notre chien est rentré ravi.',
  'Très à l’écoute, a parfaitement respecté la routine et les médicaments. Je recommande sans hésiter.',
  'Ponctuel et rassurant lors de la remise. Notre chat ne s’est même pas caché, c’est dire !',
  'Communication parfaite, réponses rapides et beaucoup de bienveillance. Nous reviendrons.',
  'Un vrai coup de cœur : promenades longues, beaucoup de câlins et un compte rendu précis.',
  'Tout s’est très bien passé. Logement propre et adapté, avec un grand jardin pour jouer.',
  'Professionnel et attentionné. Notre chienne âgée a été traitée comme une reine.',
  'Très bonne garde, quelques messages un peu tardifs le soir mais rien de grave.',
  'Disponible, souple sur les horaires de récupération et de très bon conseil.',
  'Nous partons l’esprit tranquille grâce aux nouvelles régulières. Merci encore !',
];
/** Written reviews generated for a demo sitter (the counter on the profile keeps the full total). */
export const DEMO_REVIEWS_SHOWN = 10;
const DAY = 86_400_000;
const REFERENCE = Date.parse('2026-11-25T12:00:00Z');

const seedOf = (id: string) => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Deterministic written reviews matching the demo sitter's rating, newest first. Removed with the demo data in phase 2. */
export function demoReviews(sitter: Pick<SitterProfile, 'id' | 'rating' | 'reviewCount'>): PublicReview[] {
  if (!sitter.reviewCount || sitter.rating == null) return [];
  const seed = seedOf(sitter.id);
  const share5 = Math.min(1, Math.max(0, sitter.rating - 4)); // share of 5-star reviews for a 4.x rating
  return Array.from({ length: Math.min(sitter.reviewCount, DEMO_REVIEWS_SHOWN) }, (_, i) => {
    const frac = ((seed % 97) / 97 + i * 0.618) % 1;
    const rating = sitter.rating! >= 4 ? (frac < share5 ? 5 : 4) : frac < 0.5 ? 4 : 3;
    return {
      id: `${sitter.id}-r${i}`,
      author: AUTHORS[(seed + i * 5) % AUTHORS.length],
      rating,
      comment: COMMENTS[(seed + i * 3) % COMMENTS.length],
      createdAt: new Date(REFERENCE - (i * 11 + (seed % 5)) * DAY).toISOString(),
    };
  });
}

/** True once the review is visible to everyone: both sides reviewed, or 14 days after the end of the mission. */
export function isReviewPublished(chat: Pick<MissionChat, 'reviews' | 'endedAt'>, now = Date.now()): boolean {
  if (chat.reviews?.owner && chat.reviews?.sitter) return true;
  return !!chat.endedAt && now - Date.parse(chat.endedAt) >= REVIEW_PUBLISH_DAYS * DAY;
}

/** The owner's own published reviews of this sitter (local missions), then the demo ones, newest first. */
export function sitterReviews(
  sitter: Pick<SitterProfile, 'id' | 'rating' | 'reviewCount'>,
  missions: { sitterId?: string; chat: Pick<MissionChat, 'reviews' | 'endedAt' | 'requestId'> }[],
  ownerName: string,
  now = Date.now(),
): PublicReview[] {
  const mine = missions.flatMap(({ sitterId, chat }) => {
    const r = chat.reviews?.owner;
    if (sitterId !== sitter.id || !r || !isReviewPublished(chat, now)) return [];
    return [{ id: `${chat.requestId}-owner`, author: ownerName, rating: r.rating, comment: r.comment, createdAt: r.createdAt }];
  });
  return [...mine, ...demoReviews(sitter)].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

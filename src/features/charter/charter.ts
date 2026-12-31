/**
 * Charte du Pet Sitter 4PetsGo (founder's decision of 29/12/2026, our own wording: ⚠️ à valider par un juriste).
 * Accepted at sign-up, and at the next visit by the Pet Sitters already registered. Raise CHARTER_VERSION (and
 * `private.current_charter_version()` on the server) whenever the text changes: everyone accepts it again.
 */
/** Version 2 (31/12/2026): insurance for the whole mission, certificate on request, the rules of the country where the
 * animal is looked after (v1 kept in docs/legal/archive). */
export const CHARTER_VERSION = 2;

export type CharterRule = { icon: 'calendar' | 'heart' | 'dog' | 'file-text' | 'scale-balance' | 'shield'; title: string; body: string };

export const CHARTER_RULES: CharterRule[] = [
  { icon: 'calendar', title: 'Agenda à jour', body: 'Je tiens mon agenda et mes vacances à jour.' },
  {
    icon: 'heart',
    title: 'Bien-être',
    body: 'Je veille à la sécurité, au confort, à l’hygiène et au bon logement des animaux. Un chien ou un chat ne dort jamais dehors et n’est jamais enfermé en cage ou en box.',
  },
  { icon: 'dog', title: 'Sécurité', body: 'En promenade, le chien reste en laisse ; le chat ne sort pas de la maison, sauf demande du propriétaire.' },
  {
    icon: 'file-text',
    title: 'Déclarations',
    body: 'Je respecte mes obligations déclaratives et fiscales dans mon pays, selon mon statut de particulier ou de professionnel.',
  },
  { icon: 'scale-balance', title: 'Lois', body: 'Je respecte les règles du pays où je garde l’animal.' },
  { icon: 'shield', title: 'Assurance', body: 'Pendant toute la mission, je suis couvert par une assurance responsabilité civile qui couvre la garde d’animaux confiés. J’en fournis l’attestation à la demande de 4PetsGo ou du propriétaire. 4PetsGo ne fournit pas d’assurance.' },
];

export const CHARTER_SUMMARY = ['Agenda et vacances à jour', 'Bien-être et sécurité des animaux', 'Déclarations, lois du pays, assurance RC'];

/** A Pet Sitter who has not accepted the current version yet (never accepted, or an older text). */
export const needsCharter = (sitter: { charterVersion?: number } | undefined) => !!sitter && (sitter.charterVersion ?? 0) < CHARTER_VERSION;

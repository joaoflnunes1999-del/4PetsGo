/**
 * Emergencies during a mission (legal review, block B7, mock-up approved by the founder on 31/12/2026): each action of
 * the « Urgence » sheet is written in the chat for both parties (`log_emergency`, event `emergency`).
 */
import type { ChatParty } from '@/features/chat/types';

export type EmergencyAction = 'call_owner' | 'call_sitter' | 'call_contact' | 'call_vet' | 'find_vet';

const TEXT: Record<EmergencyAction, string> = {
  call_owner: 'Urgence · le Pet Sitter appelle le propriétaire',
  call_sitter: 'Urgence · le propriétaire appelle le Pet Sitter',
  call_contact: 'Urgence · appel au contact d’urgence',
  call_vet: 'Urgence · appel au vétérinaire habituel',
  find_vet: 'Urgence · recherche d’un vétérinaire de garde',
};

/** The chat line of an emergency event, or undefined for an unknown action. */
export function emergencyText(action: unknown): string | undefined {
  return typeof action === 'string' && action in TEXT ? TEXT[action as EmergencyAction] : undefined;
}

/** « Appeler le propriétaire » for the Pet Sitter, « Appeler le Pet Sitter » for the Owner. */
export function callOtherAction(viewer: ChatParty): EmergencyAction {
  return viewer === 'sitter' ? 'call_owner' : 'call_sitter';
}

/** `tel:` link of a phone number as typed (spaces, dots and dashes removed; a leading + kept), or undefined. */
export function telLink(phone: string | undefined): string | undefined {
  const p = (phone ?? '').replace(/[\s.\-()]/g, '');
  return /^\+?\d{4,15}$/.test(p) ? `tel:${p}` : undefined;
}

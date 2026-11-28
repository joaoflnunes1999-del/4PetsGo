import type { RequestStatus } from '@/domain/types';

export const REQUEST_BADGE: Record<RequestStatus, { label: string; tone: 'primary' | 'success' | 'warning' | 'muted' }> = {
  open: { label: 'En cours', tone: 'primary' },
  locked: { label: 'Mission verrouillée', tone: 'success' },
  expired: { label: 'Expirée', tone: 'warning' },
  cancelled: { label: 'Annulée', tone: 'muted' },
};

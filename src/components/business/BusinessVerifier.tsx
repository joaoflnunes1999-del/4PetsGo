import { useEffect, useRef } from 'react';

import { verifyBusiness } from '@/lib/business';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useAppStore } from '@/store/useAppStore';

/**
 * Statut du Pet Sitter (29/12/2026): once the Pet Sitter's profile is on the server, a business number not yet checked
 * goes to the register (verify-business), once. The server records the answer and gives the badge; the device keeps
 * the answer to show it (profile edit). Register down: tried again at the next start (no polling).
 */
export function BusinessVerifier() {
  const sitter = useAppStore((s) => (s.role === 'sitter' ? s.mySitter : undefined));
  const onServer = useAppStore((s) => !!s.sync?.uid && !!s.sync.hashes.sitter);
  const update = useAppStore((s) => s.updateMySitter);
  const asked = useRef<string>(undefined);
  const business = sitter?.sitterStatus === 'professional' ? sitter.business : undefined;
  const pending = !!business && sitter?.businessCheck?.number !== business.number;
  const key = business ? `${business.country}:${business.number}` : '';
  useEffect(() => {
    if (!isSupabaseConfigured || !onServer || !pending || !business || asked.current === key) return;
    asked.current = key;
    void verifyBusiness(business.country, business.number).then((r) => {
      if ('unavailable' in r) return;
      update({
        businessCheck: { number: business.number, verified: r.verified, failure: r.failure, name: r.name },
        businessVerifiedAt: r.verified ? new Date().toISOString() : undefined,
      });
    });
  }, [onServer, pending, business, key, update]);
  return null;
}

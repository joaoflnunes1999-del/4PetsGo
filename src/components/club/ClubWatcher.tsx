import { useEffect } from 'react';

import { isClubActive, nextClubWatch } from '@/features/club/club';
import { toIsoDay } from '@/lib/dates';
import { allSitters, useAppStore } from '@/store/useAppStore';

/**
 * Owner Club availability alerts (founder's decision of 03/12/2026): each time the Pet Sitters, their agendas or
 * the favourites change, compare with the last look (`nextClubWatch`, pure and tested). Members only; renders nothing.
 */
export function ClubWatcher() {
  const owner = useAppStore((s) => s.owner);
  const remote = useAppStore((s) => s.remoteSitters);
  const loads = useAppStore((s) => s.remoteLoads);
  const favorites = useAppStore((s) => s.favoriteSitterIds);
  const member = isClubActive(owner);
  const home = owner?.location;
  useEffect(() => {
    if (!member) return;
    const st = useAppStore.getState();
    const sitters = allSitters(st.mySitter, remote);
    const next = nextClubWatch(st.clubWatch, { sitters, favorites, home, today: toIsoDay(new Date()), now: new Date().toISOString() });
    const prev = st.clubWatch;
    if (!prev || JSON.stringify(prev) !== JSON.stringify(next)) st.setClubWatch(next);
  }, [member, remote, loads, favorites, home]);
  return null;
}

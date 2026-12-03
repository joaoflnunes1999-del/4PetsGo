import { useEffect, useState } from 'react';

import { DOHERTY_MS } from '@/features/motion/doherty';

/** True once `flag` has stayed true for `ms` (400 ms by default), false as soon as it drops (UX law 9). */
export function useDelayedFlag(flag: boolean, ms = DOHERTY_MS): boolean {
  // The wait it belongs to: a new wait starts over, an old « late » never shows.
  const [lateFor, setLateFor] = useState<number>(-1);
  const [wait, setWait] = useState(0);
  const [was, setWas] = useState(flag);
  if (flag !== was) {
    setWas(flag);
    if (flag) setWait((w) => w + 1);
  }
  useEffect(() => {
    if (!flag) return;
    const t = setTimeout(() => setLateFor(wait), ms);
    return () => clearTimeout(t);
  }, [flag, ms, wait]);
  return flag && lateFor === wait;
}

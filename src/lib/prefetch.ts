import { Image } from 'expo-image';

import { prefetchable } from '@/features/motion/doherty';

const warmed = new Set<string>();

/** Loads the photos the member is about to open into the cache, so the next screen shows them at once (UX law 9). */
export function prefetchImages(uris: (string | undefined | null)[]) {
  const todo = prefetchable(uris).filter((u) => !warmed.has(u));
  if (!todo.length) return;
  todo.forEach((u) => warmed.add(u));
  Image.prefetch(todo, 'memory-disk').catch(() => todo.forEach((u) => warmed.delete(u)));
}

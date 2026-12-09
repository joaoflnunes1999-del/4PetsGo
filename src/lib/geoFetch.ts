import { Platform } from 'react-native';

import { geoBase, geoProxied } from '@/features/location/geoProxy';

/** Where the app asks the address directories: our own domain (features/location/geoProxy). */
const base = () => geoBase(Platform.OS === 'web' && typeof location !== 'undefined' ? location.hostname : undefined);

/**
 * One directory answer through 4petsgo.com, with its own time limit: a slow directory never holds back the others.
 * `undefined` when it does not answer (offline, cancelled, down, or too slow).
 */
export async function geoJson(url: string, signal?: AbortSignal, ms = 5000): Promise<unknown> {
  const ctrl = new AbortController();
  const stop = () => ctrl.abort();
  signal?.addEventListener('abort', stop);
  const timer = setTimeout(stop, ms);
  try {
    const res = await fetch(geoProxied(url, base()), { signal: ctrl.signal });
    return res.ok ? await res.json() : undefined;
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', stop);
  }
}

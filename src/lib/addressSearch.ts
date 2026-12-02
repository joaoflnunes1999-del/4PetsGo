import type { Country } from '@/domain/types';
import { fromGeoAdmin, fromGeopf, mergeSuggestions, searchUrls, type AddressSuggestion } from '@/features/location/addressSearch';

async function getJson(url: string, signal: AbortSignal): Promise<unknown> {
  try {
    const res = await fetch(url, { signal });
    return res.ok ? await res.json() : undefined;
  } catch {
    return undefined; // offline, cancelled, or one directory down: the other still answers
  }
}

/**
 * Suggestions for what the member is typing (France and Switzerland at once, see features/location/addressSearch).
 * `signal` cancels a search the next keystroke made useless; never more than 4 seconds.
 */
export async function searchAddresses(query: string, prefer: Country, signal: AbortSignal): Promise<AddressSuggestion[]> {
  const urls = searchUrls(query);
  if (!urls) return [];
  const ctrl = new AbortController();
  const stop = () => ctrl.abort();
  signal.addEventListener('abort', stop);
  const timer = setTimeout(stop, 4000);
  try {
    const [fr, ch] = await Promise.all([getJson(urls.fr, ctrl.signal), getJson(urls.ch, ctrl.signal)]);
    return mergeSuggestions(query, fromGeopf(fr), fromGeoAdmin(ch), prefer);
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', stop);
  }
}

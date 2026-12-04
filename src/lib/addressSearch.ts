import type { Country } from '@/domain/types';
import { fromGeoAdmin, fromGeopf, fromPhoton, mergeSuggestions, searchUrls, type AddressSuggestion } from '@/features/location/addressSearch';
import { postalTownFallbackUrl, postalTownUrl, townFromGeoAdmin, townFromGeopf, townFromPhoton, type PostalTown } from '@/features/location/postalTown';

async function getJson(url: string, signal: AbortSignal): Promise<unknown> {
  try {
    const res = await fetch(url, { signal });
    return res.ok ? await res.json() : undefined;
  } catch {
    return undefined; // offline, cancelled, or one directory down: the other still answers
  }
}

/**
 * Suggestions for what the member is typing (France, Switzerland and the other served countries at once, see
 * features/location/addressSearch).
 * `signal` cancels a search the next keystroke made useless; never more than 4 seconds.
 */
export async function searchAddresses(query: string, prefer: Country, signal: AbortSignal): Promise<AddressSuggestion[]> {
  const urls = searchUrls(query, prefer);
  if (!urls) return [];
  const ctrl = new AbortController();
  const stop = () => ctrl.abort();
  signal.addEventListener('abort', stop);
  const timer = setTimeout(stop, 4000);
  try {
    const [fr, ch, eu] = await Promise.all([getJson(urls.fr, ctrl.signal), getJson(urls.ch, ctrl.signal), getJson(urls.eu, ctrl.signal)]);
    return mergeSuggestions(query, fromGeopf(fr), fromGeoAdmin(ch), prefer, fromPhoton(eu));
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', stop);
  }
}

/** The town of a postal code, from the official directory of its country (4 seconds at most; undefined offline). */
export async function lookupPostalTown(code: string, country: Country): Promise<PostalTown | undefined> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const json = await getJson(postalTownUrl(code, country), controller.signal);
    if (country === 'FR') return townFromGeopf(json, code);
    if (country === 'CH') return townFromGeoAdmin(json, code);
    const found = townFromPhoton(json, code, country);
    const fallback = found ? undefined : postalTownFallbackUrl(code, country);
    return found ?? (fallback ? townFromPhoton(await getJson(fallback, controller.signal), code.slice(0, 4), country) : undefined);
  } finally {
    clearTimeout(timer);
  }
}

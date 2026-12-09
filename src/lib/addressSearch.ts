import type { Country } from '@/domain/types';
import { fromGeoAdmin, fromGeopf, fromPhoton, mergeSuggestions, searchUrls, type AddressSuggestion } from '@/features/location/addressSearch';
import { geoJson } from '@/lib/geoFetch';
import { postalTownFallbackUrl, postalTownUrl, townFromGeoAdmin, townFromGeopf, townFromPhoton, type PostalTown } from '@/features/location/postalTown';

/**
 * Suggestions for what the member is typing (France, Switzerland and the other served countries at once, see
 * features/location/addressSearch), through 4petsgo.com. `signal` cancels a search the next keystroke made useless;
 * each directory has its own 5 seconds. `unavailable` when none of them answered (the member is told).
 */
export async function searchAddresses(query: string, prefer: Country, signal: AbortSignal): Promise<{ list: AddressSuggestion[]; unavailable: boolean }> {
  const urls = searchUrls(query, prefer);
  if (!urls) return { list: [], unavailable: false };
  const [fr, ch, eu] = await Promise.all([geoJson(urls.fr, signal), geoJson(urls.ch, signal), geoJson(urls.eu, signal)]);
  return { list: mergeSuggestions(query, fromGeopf(fr), fromGeoAdmin(ch), prefer, fromPhoton(eu)), unavailable: !fr && !ch && !eu };
}

/** The town of a postal code, from the official directory of its country (4 seconds at most; undefined offline). */
export async function lookupPostalTown(code: string, country: Country): Promise<PostalTown | undefined> {
  const json = await geoJson(postalTownUrl(code, country));
  if (country === 'FR') return townFromGeopf(json, code);
  if (country === 'CH') return townFromGeoAdmin(json, code);
  const found = townFromPhoton(json, code, country);
  const fallback = found ? undefined : postalTownFallbackUrl(code, country);
  return found ?? (fallback ? townFromPhoton(await geoJson(fallback), code.slice(0, 4), country) : undefined);
}

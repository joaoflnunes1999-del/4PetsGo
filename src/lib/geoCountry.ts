/** Where the visitor is, as told by our Worker (`geo_cc` cookie, country of the connection) on the web; else nothing. */
export function geoCountry(): string | undefined {
  if (typeof document === 'undefined') return undefined;
  const raw = document.cookie.split(';').map((c) => c.trim()).find((c) => c.startsWith('geo_cc='))?.slice(7);
  return raw && /^[A-Z]{2}$/.test(raw) ? raw : undefined;
}

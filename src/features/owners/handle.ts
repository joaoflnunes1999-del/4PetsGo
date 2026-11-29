/**
 * Personal handles (founder decision 30/11/2026): the owner gets "@julie77", each pet "@Pistache.julie77".
 * The pet handle is only shown when its profile is shared. Uniqueness is enforced server-side in phase 2.
 */

const ascii = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Lower-case letters and digits only ("Zoé-Anne" → "zoeanne"), at most 20 characters. */
export function handleSlug(text: string): string {
  return ascii(text).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20);
}

/** Owner handle without "@": slug of the first name + a two-digit suffix (10–99), e.g. "julie77". */
export function ownerHandle(firstName: string, suffix: number): string {
  const n = Math.min(99, Math.max(10, Math.round(suffix)));
  return `${handleSlug(firstName) || 'membre'}${n}`;
}

/** "@Pistache.julie77": the pet's name (capitalised, letters and digits only) then the owner handle. */
export function petHandle(petName: string, owner: string): string {
  const slug = handleSlug(petName) || 'animal';
  return `@${slug.charAt(0).toUpperCase()}${slug.slice(1)}.${owner.replace(/^@/, '')}`;
}

/** Random two-digit suffix for a new owner handle. */
export const randomHandleSuffix = () => 10 + Math.floor(Math.random() * 90);

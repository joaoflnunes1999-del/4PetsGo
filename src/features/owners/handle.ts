/**
 * Usernames (founder decisions of 30/11 and 01/12/2026): every member gets one when the account is created,
 * e.g. "Julie41" (first name without accents or symbols, capitalised, then two digits). It is the name shown
 * on the member's profile, it is unique whatever the case and it never changes. Each pet's handle is
 * "@Pistache.Julie41", only shown when its profile is shared. The server enforces uniqueness
 * (supabase/migrations/20261201101153_usernames.sql); locally the app avoids the names it already knows.
 */

const ascii = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Lower-case letters and digits only ("Zoé-Anne" → "zoeanne"), at most 20 characters. */
export function handleSlug(text: string): string {
  return ascii(text).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 20);
}

/** "Zoé-Anne" → "Zoeanne" ("Membre" when nothing is left). */
export function handleBase(firstName: string): string {
  const slug = handleSlug(firstName);
  return slug ? slug.charAt(0).toUpperCase() + slug.slice(1) : 'Membre';
}

/** Username without "@": capitalised first name + a two-digit suffix (10–99), e.g. "Julie77". */
export function ownerHandle(firstName: string, suffix: number): string {
  const n = Math.min(99, Math.max(10, Math.round(suffix)));
  return `${handleBase(firstName)}${n}`;
}

/** Same rule as the server: two random digits, then three, then four, never a name already taken (any case). */
export function uniqueHandle(firstName: string, taken: Iterable<string>, random: () => number = Math.random): string {
  const used = new Set([...taken].map((h) => h.replace(/^@/, '').toLowerCase()));
  const base = handleBase(firstName);
  for (let attempt = 1; attempt <= 200; attempt++) {
    const digits = attempt <= 60 ? 2 : attempt <= 140 ? 3 : 4;
    const low = 10 ** (digits - 1);
    const candidate = `${base}${low + Math.floor(random() * 9 * low)}`;
    if (!used.has(candidate.toLowerCase())) return candidate;
  }
  throw new Error('HANDLE_EXHAUSTED');
}

/** "@Pistache.Julie77": the pet's name (capitalised, letters and digits only) then the owner's username. */
export function petHandle(petName: string, owner: string): string {
  return `@${handleBase(petName) === 'Membre' ? 'Animal' : handleBase(petName)}.${owner.replace(/^@/, '')}`;
}

/** Random two-digit suffix for a new username. */
export const randomHandleSuffix = () => 10 + Math.floor(Math.random() * 90);

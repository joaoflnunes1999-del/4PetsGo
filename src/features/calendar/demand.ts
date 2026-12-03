/**
 * Demand map of the Pro agenda (founder's decision of 03/12/2026): each coming day gets a level from the number of
 * requests covering it in the sitter's area (server: my_area_demand, counts only). Levels are relative to the
 * area's own usual demand, so a quiet area still shows its busy days.
 */
export type DemandLevel = 0 | 1 | 2 | 3;

export function demandLevels(counts: Record<string, number>): Record<string, DemandLevel> {
  const values = Object.values(counts).filter((n) => n > 0).sort((a, b) => a - b);
  if (!values.length) return {};
  const median = values[Math.floor((values.length - 1) / 2)];
  const high = Math.max(3, median * 2);
  const out: Record<string, DemandLevel> = {};
  Object.entries(counts).forEach(([day, n]) => {
    if (n <= 0) return;
    out[day] = n >= high ? 3 : n > median ? 2 : 1;
  });
  return out;
}

/** The busiest coming days (« Forte demande »), at most `max`, soonest first. */
export const peakDays = (levels: Record<string, DemandLevel>, max = 5): string[] =>
  Object.keys(levels)
    .filter((d) => levels[d] === 3)
    .sort()
    .slice(0, max);

/**
 * Demo and E2E (no Supabase project): believable demand for the next `days` days, the same for the same dates —
 * weekends, Christmas week and summer holidays busier. Never used with a real account.
 */
export function demoAreaDemand(today: string, days = 183): Record<string, number> {
  const out: Record<string, number> = {};
  const t0 = Date.parse(`${today}T12:00:00Z`);
  for (let i = 0; i < days; i++) {
    const d = new Date(t0 + i * 86400_000);
    const iso = d.toISOString().slice(0, 10);
    const md = iso.slice(5);
    const weekend = d.getUTCDay() === 0 || d.getUTCDay() === 6;
    const holidays = md >= '12-20' || md <= '01-03' || (md >= '07-05' && md <= '08-25');
    const n = (holidays ? 6 : 1) + (weekend ? 2 : 0) + (d.getUTCDate() % 3 === 0 ? 1 : 0);
    if (n > 1) out[iso] = n;
  }
  return out;
}

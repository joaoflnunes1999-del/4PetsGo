/**
 * Pricing tables of 4PetsGo Pro and the Owner Club (founder's request of 17/12/2026): the yearly plan compared with
 * twelve months of the monthly one. The crossed reference price is always that real amount (12 × monthly), never an
 * invented « before » price (EU Omnibus directive, art. L112-1-1 Code de la consommation, Swiss OIP).
 */

/** What twelve months of the monthly plan cost: the crossed reference of the yearly plan. */
export const twelveMonthsCents = (monthlyCents: number): number => monthlyCents * 12;

/** Saving of the yearly plan against twelve months, in whole percent, rounded down so it is never overstated. */
export function yearlySavingPercent(yearlyCents: number, monthlyCents: number): number {
  return Math.floor((1 - yearlyCents / twelveMonthsCents(monthlyCents)) * 100);
}

/** One month of the yearly plan, rounded to the cent. */
export const yearlyPerMonthCents = (yearlyCents: number): number => Math.round(yearlyCents / 12);

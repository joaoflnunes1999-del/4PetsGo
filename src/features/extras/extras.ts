/**
 * Paid extras of « Ma vitrine » (4PetsGo Pro, founder's decisions of 03/12/2026): a Pro Pet Sitter lists the extras
 * they offer; the Owner asks for some in a request with a price for each (at least 1 € / CHF 1 per unit), and the
 * Pet Sitter answers with two prices: the stay and each extra (e.g. 154 € for the stay, 3 € per bath). A bath or a
 * trip to the vet is paid per unit; medication and injections are one price for the whole stay. An offer's
 * priceCents is the TOTAL (stay + extras), so fees, commission, payment and wallet stay unchanged. Pure and tested;
 * the server applies the same rules (private.clean_extras, private.extras_total).
 */
import type { IconName } from '@/components/ui';

export type ExtraKey = 'bath' | 'vetTransport' | 'medication' | 'injections';
export type ExtraKind = 'unit' | 'stay';
export type RequestExtra = { key: ExtraKey; qty: number };
export type ExtraPrices = Partial<Record<ExtraKey, number>>;

export const EXTRAS: { key: ExtraKey; label: string; kind: ExtraKind; icon: IconName }[] = [
  { key: 'bath', label: 'Bain', kind: 'unit', icon: 'mci:shower-head' },
  { key: 'vetTransport', label: 'Transport chez le vétérinaire', kind: 'unit', icon: 'mci:car' },
  { key: 'medication', label: 'Administration de médicaments', kind: 'stay', icon: 'mci:pill' },
  { key: 'injections', label: 'Injections / insuline', kind: 'stay', icon: 'mci:needle' },
];
export const EXTRA_KEYS = EXTRAS.map((e) => e.key);
export const EXTRA_MIN_CENTS = 100;
export const EXTRA_MAX_QTY = 30;

export const extraInfo = (key: ExtraKey) => EXTRAS.find((e) => e.key === key)!;
export const isExtraKey = (k: unknown): k is ExtraKey => typeof k === 'string' && (EXTRA_KEYS as string[]).includes(k);

/** Known extras only, once each; a stay price counts once; units between 1 and 30. */
export function cleanExtras(input: unknown): RequestExtra[] {
  if (!Array.isArray(input)) return [];
  const out: RequestExtra[] = [];
  for (const x of input as { key?: unknown; qty?: unknown }[]) {
    if (!isExtraKey(x?.key) || out.some((o) => o.key === x.key)) continue;
    const qty = extraInfo(x.key).kind === 'stay' ? 1 : Math.round(Number(x.qty));
    if (qty >= 1 && qty <= EXTRA_MAX_QTY) out.push({ key: x.key, qty });
  }
  return out;
}

/** Total of the extras, or undefined when one has no price or less than the minimum. */
export function extrasTotal(extras: RequestExtra[] | undefined, prices: ExtraPrices | undefined): number | undefined {
  let total = 0;
  for (const e of extras ?? []) {
    const p = prices?.[e.key];
    if (p === undefined || !Number.isFinite(p) || p < EXTRA_MIN_CENTS) return undefined;
    total += Math.round(p) * e.qty;
  }
  return total;
}

/** Only the prices of the given extras. */
export const pickPrices = (extras: RequestExtra[] | undefined, prices: ExtraPrices | undefined): ExtraPrices =>
  Object.fromEntries((extras ?? []).filter((e) => prices?.[e.key] !== undefined).map((e) => [e.key, prices![e.key]]));

/** The price of the stay itself in an offer (its total minus the extras). */
export const stayCents = (priceCents: number, extras: RequestExtra[] | undefined, prices: ExtraPrices | undefined) =>
  priceCents - (extrasTotal(extras, prices) ?? 0);

/** The extras of a request a Pet Sitter receives: those they offer, while Pro. */
export const extrasForSitter = (requested: RequestExtra[], sitter: { extras?: ExtraKey[]; pro: boolean }) =>
  sitter.pro ? requested.filter((e) => sitter.extras?.includes(e.key)) : [];

/** « Bain × 2 », « Administration de médicaments (séjour) ». */
export const extraLine = (e: RequestExtra) => (extraInfo(e.key).kind === 'stay' ? `${extraInfo(e.key).label} (séjour)` : `${extraInfo(e.key).label} × ${e.qty}`);
/** « / bain », « / séjour » next to a unit price. */
export const perUnit = (key: ExtraKey) => (extraInfo(key).kind === 'stay' ? 'pour le séjour' : 'par unité');

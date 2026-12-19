/**
 * Tips at the end of a mission (founder's decisions of 19/12/2026): asked with the Owner's review, like Uber, with
 * 5 / 10 / 15 or « Aucun » and « Autre montant » (2 to 100). A separate payment: 5 % + 0,25 of payment fees, the
 * rest goes to the Pet Sitter without commission. The server decides (tip_quote); these mirror it to show the split
 * before paying. Pure and tested.
 */
import type { Currency } from '@/domain/types';

export const TIP_PRESETS_CENTS = [500, 1000, 1500] as const;
/** Days after the end of the mission during which a tip can be left (same as the reviews). */
export const TIP_WINDOW_DAYS = 14;

export type TipSettings = { feeRate: number; feeFixedCents: number; minCents: number; maxCents: number };
export type TipSettingsByCurrency = Partial<Record<Currency, TipSettings>>;

/** The tip shown in the chat once paid (event `tip_paid`). */
export type PaidTip = { amountCents: number; netCents: number; feeCents: number; currency: Currency; paidAt: string };

/** Fees and what the Pet Sitter receives (same rounding as the server: half up, never the whole tip). */
export function tipSplit(amountCents: number, s: TipSettings): { feeCents: number; netCents: number } {
  const feeCents = Math.min(amountCents - 1, Math.round(amountCents * s.feeRate) + s.feeFixedCents);
  return { feeCents, netCents: amountCents - feeCents };
}

/** « 2 », « 2,50 », « 2.5 » → cents; anything else → undefined. */
export function parseTipAmount(text: string): number | undefined {
  const m = text.trim().replace(/\s|€|CHF/gi, '').match(/^(\d{1,4})(?:[.,](\d{1,2}))?$/);
  if (!m) return undefined;
  return Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0'));
}

export const tipAmountValid = (cents: number | undefined, s: TipSettings) => cents !== undefined && cents >= s.minCents && cents <= s.maxCents;

/** « 5 % + 0,25 € » as written under the split. */
export function feeRule(s: TipSettings, money: (cents: number) => string): string {
  const pct = String(Math.round(s.feeRate * 10000) / 100).replace('.', ',');
  return s.feeFixedCents ? `${pct} % + ${money(s.feeFixedCents)}` : `${pct} %`;
}

/** Can the Owner still leave a tip (mission ended less than 14 days ago, none paid yet)? */
export function tipOpen(args: { endedAt?: string; tip?: PaidTip; now: number }): boolean {
  if (args.tip || !args.endedAt) return false;
  return args.now - new Date(args.endedAt).getTime() <= TIP_WINDOW_DAYS * 86_400_000;
}

/** The `tip_paid` event's payload → the tip of the chat. */
export function paidTipFrom(payload: Record<string, unknown> | null | undefined, at: string): PaidTip | undefined {
  const n = (k: string) => (typeof payload?.[k] === 'number' ? (payload[k] as number) : undefined);
  const amountCents = n('amount_cents');
  const netCents = n('net_cents');
  const currency = payload?.currency;
  if (amountCents === undefined || netCents === undefined || (currency !== 'EUR' && currency !== 'CHF')) return undefined;
  return { amountCents, netCents, feeCents: n('fee_cents') ?? amountCents - netCents, currency, paidAt: at };
}

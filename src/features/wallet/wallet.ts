/**
 * Pet Sitter wallet (founder's request, 02/12/2026): as soon as a mission is accepted its pay shows in the wallet,
 * greyed out and "held" until the mission is completed (the Owner types the end-of-mission code), then
 * "available", then "paid out" once transferred to the bank. Amounts are what the Pet Sitter receives (commission
 * already taken off). The server's wallet entries are the truth when there are some (exact share, pro rata,
 * cancellation fee); before them the agreed price minus the commission is shown. Pure and tested.
 */
import type { BookingRequest, Currency, ServiceType } from '@/domain/types';
import { agreedOffer, agreedPriceCents } from '@/features/booking/negotiation';
import { sitterNetCents } from '@/features/pricing/sitterShare';

export type WalletState = 'held' | 'available' | 'paid_out';

/** What the server says about the mission of a request (missions + wallet_entries rows). */
export type ServerMissionMoney = {
  missionStatus: 'pending_payment' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled';
  entry?: { amountCents: number; currency: Currency; status: 'held' | 'available' | 'paid_out' | 'cancelled' };
  /** The Owner's tip once paid (mission_tips, 19/12/2026): what the Pet Sitter receives, fees taken off. */
  tip?: { netCents: number; currency: Currency; status: 'paid' | 'transferred' | 'reversed' };
};

export type WalletLine = {
  requestId: string;
  /** A tip is its own line, never added to the mission's pay (founder's request of 19/12/2026). */
  kind: 'mission' | 'tip';
  state: WalletState;
  amountCents: number;
  currency: Currency;
  service: ServiceType;
  startDate: string;
  days: number;
  petNames: string;
  ownerName?: string;
  /** Accepted but not paid yet by the Owner (mission "confirmée", founder's decision of 02/12/2026). */
  awaitingPayment?: boolean;
};

export type WalletTotals = { currency: Currency; heldCents: number; availableCents: number; paidOutCents: number };

export function walletLines(args: {
  requests: BookingRequest[];
  sitterId: string;
  commissionRate: number;
  /** Request id → server data (signed-in Pet Sitter); empty in the demo. */
  server?: Record<string, ServerMissionMoney>;
  /** Request id → local chat status (demo missions on this device). */
  localStatus?: Record<string, 'confirmed' | 'in_progress' | 'completed'>;
}): WalletLine[] {
  const lines: WalletLine[] = [];
  for (const r of args.requests) {
    if (r.lockedSitterId !== args.sitterId) continue;
    const s = args.server?.[r.id];
    // A cancelled request still shows a cancellation fee owed to the Pet Sitter (server entry).
    if (r.status !== 'locked' && !(r.status === 'cancelled' && s?.entry)) continue;
    const agreed = agreedOffer(r);
    const base = {
      requestId: r.id,
      service: r.service,
      startDate: r.startDate,
      days: r.days,
      petNames: (r.petSummaries ?? []).map((p) => p.name).join(' & '),
      ownerName: r.ownerName,
      kind: 'mission' as const,
    };
    // A paid tip: available at once (the mission is over), « Versé » once transferred; a disputed one is gone.
    if (s?.tip && s.tip.status !== 'reversed') {
      lines.push({ ...base, kind: 'tip', state: s.tip.status === 'transferred' ? 'paid_out' : 'available', amountCents: s.tip.netCents, currency: s.tip.currency });
    }
    if (s?.entry) {
      // A cancelled entry is money the Pet Sitter will not receive.
      if (s.entry.status === 'cancelled') continue;
      lines.push({ ...base, state: s.entry.status, amountCents: s.entry.amountCents, currency: s.entry.currency });
      continue;
    }
    // Cancelled before the hand-over without a fee for the Pet Sitter: nothing to show.
    if (s?.missionStatus === 'cancelled' || !agreed) continue;
    const done = s ? s.missionStatus === 'completed' : args.localStatus?.[r.id] === 'completed';
    const awaitingPayment = s ? s.missionStatus === 'pending_payment' : !args.localStatus?.[r.id];
    lines.push({
      ...base,
      awaitingPayment,
      state: done ? 'available' : 'held',
      amountCents: sitterNetCents(agreedPriceCents(r) ?? agreed.priceCents, args.commissionRate),
      currency: r.currency,
    });
  }
  // Newest first; a tip right after its mission.
  return lines.sort((a, b) => b.startDate.localeCompare(a.startDate) || (a.kind === b.kind ? 0 : a.kind === 'tip' ? -1 : 1));
}

/** Balances per currency (a Pet Sitter can work in France and in Switzerland). */
export function walletTotals(lines: WalletLine[]): WalletTotals[] {
  const by = new Map<Currency, WalletTotals>();
  for (const l of lines) {
    const t = by.get(l.currency) ?? { currency: l.currency, heldCents: 0, availableCents: 0, paidOutCents: 0 };
    if (l.state === 'held') t.heldCents += l.amountCents;
    else if (l.state === 'available') t.availableCents += l.amountCents;
    else t.paidOutCents += l.amountCents;
    by.set(l.currency, t);
  }
  return [...by.values()];
}

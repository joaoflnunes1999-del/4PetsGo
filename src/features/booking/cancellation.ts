/**
 * Cancellation before the drop-off (founder rules, 25/11/2026). Mirrors private.cancellation_refund_rate (SQL).
 *  > 7 days before the start: 100 % refunded · 3–7 days: 75 % · 24–72 h: 50 % · < 24 h: 0 % (founder's decision of
 *  06/12/2026, for every service; 14 days before).
 *  Cancelled by the sitter → always 100 %, 5 % fee included.
 *  The sitter may waive the cancellation fee (compassion) → service price 100 %, but 4PetsGo keeps its 5 % fee.
 *  Owner cancels → 4PetsGo's service fee is never refunded (Club or not).
 *  Owner Club member (founder's decision, 09/12/2026): 100 % of the service price refunded up to 24 h before the
 *  start, then 25 % (the member pays 75 %); the Pet Sitter gets no cancellation fee before 24 h.
 */
export function cancellationRefundRate(hoursBeforeStart: number, ownerClub = false): number {
  if (ownerClub) return hoursBeforeStart >= 24 ? 1 : 0.25;
  if (hoursBeforeStart > 7 * 24) return 1;
  if (hoursBeforeStart >= 72) return 0.75;
  if (hoursBeforeStart >= 24) return 0.5;
  return 0;
}

export function cancellationSettlement(args: {
  priceCents: number;
  ownerFeeCents: number;
  hoursBeforeStart: number;
  cancelledBy: 'owner' | 'sitter';
  commissionRate: number;
  feeWaived?: boolean;
  /** The mission was paid as an Owner Club member. */
  ownerClub?: boolean;
}) {
  const rate = args.cancelledBy === 'sitter' || args.feeWaived ? 1 : cancellationRefundRate(args.hoursBeforeStart, args.ownerClub);
  const serviceRefund = Math.round(args.priceCents * rate);
  const ownerFeeRefund = args.cancelledBy === 'sitter' ? args.ownerFeeCents : 0;
  const retained = args.priceCents - serviceRefund;
  return {
    rate,
    serviceRefundCents: serviceRefund,
    ownerFeeRefundCents: ownerFeeRefund,
    cancellationFeeCents: retained,
    sitterEarnedCents: retained - Math.round(retained * args.commissionRate),
  };
}

/** The brackets, as shown to the Owner before every payment (same values as cancellationRefundRate). */
export function cancellationBrackets(ownerClub = false): { label: string; rate: number }[] {
  if (ownerClub) {
    return [
      { label: 'Jusqu’à 24 h avant', rate: 1 },
      { label: 'Moins de 24 h avant', rate: 0.25 },
    ];
  }
  return [
    { label: 'Plus de 7 jours avant', rate: 1 },
    { label: 'De 7 à 3 jours avant', rate: 0.75 },
    { label: 'De 72 h à 24 h avant', rate: 0.5 },
    { label: 'Moins de 24 h avant', rate: 0 },
  ];
}

/** A mission that starts within 7 days: the conditions are shown in gold (« Mission proche »). */
export function isStartSoon(startDate: string, now = Date.now()): boolean {
  return new Date(`${startDate}T00:00:00`).getTime() - now <= 7 * 24 * 3_600_000;
}

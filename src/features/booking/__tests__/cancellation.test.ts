import { cancellationBrackets, cancellationRefundRate, cancellationSettlement, isStartSoon } from '../cancellation';

describe('cancellation policy', () => {
  it('applies the validated brackets', () => {
    expect(cancellationRefundRate(8 * 24)).toBe(1);
    expect(cancellationRefundRate(7 * 24)).toBe(0.75);
    expect(cancellationRefundRate(10 * 24)).toBe(1);
    expect(cancellationRefundRate(72)).toBe(0.75);
    expect(cancellationRefundRate(71)).toBe(0.5);
    expect(cancellationRefundRate(24)).toBe(0.5);
    expect(cancellationRefundRate(23)).toBe(0);
  });

  it('retains the fee for the sitter (minus commission) when the owner cancels late', () => {
    const s = cancellationSettlement({ priceCents: 8000, ownerFeeCents: 400, hoursBeforeStart: 100, cancelledBy: 'owner', commissionRate: 0.05 });
    expect(s.serviceRefundCents).toBe(6000);
    expect(s.cancellationFeeCents).toBe(2000);
    expect(s.sitterEarnedCents).toBe(1900);
  });

  it('refunds everything when the sitter cancels or waives the fee', () => {
    expect(cancellationSettlement({ priceCents: 8000, ownerFeeCents: 400, hoursBeforeStart: 2, cancelledBy: 'sitter', commissionRate: 0.05 }).rate).toBe(1);
    const waived = cancellationSettlement({ priceCents: 8000, ownerFeeCents: 400, hoursBeforeStart: 2, cancelledBy: 'owner', commissionRate: 0.05, feeWaived: true });
    expect(waived.serviceRefundCents).toBe(8000);
    expect(waived.ownerFeeRefundCents).toBe(0); // 4PetsGo keeps its 5 % fee
    expect(waived.sitterEarnedCents).toBe(0);
  });
});

describe('Owner Club cancellation', () => {
  it('refunds the whole service price up to 24 h before, keeps the 1 % fee, nothing for the Pet Sitter', () => {
    const s = cancellationSettlement({ priceCents: 21000, ownerFeeCents: 210, hoursBeforeStart: 30, cancelledBy: 'owner', commissionRate: 0.05, ownerClub: true });
    expect(s.ownerFeeRefundCents).toBe(0);
    expect(s.serviceRefundCents).toBe(21000);
    expect(s.sitterEarnedCents).toBe(0);
  });
  it('charges the member 75 % under 24 h', () => {
    const s = cancellationSettlement({ priceCents: 21000, ownerFeeCents: 210, hoursBeforeStart: 10, cancelledBy: 'owner', commissionRate: 0.05, ownerClub: true });
    expect(s.serviceRefundCents).toBe(5250);
    expect(s.cancellationFeeCents).toBe(15750);
  });
  it('shows the Club brackets before paying', () => {
    expect(cancellationBrackets(true).map((b) => b.rate)).toEqual([cancellationRefundRate(24, true), cancellationRefundRate(23, true)]);
  });
});

describe('cancellation brackets shown before paying', () => {
  it('match the refund rule', () => {
    const rates = cancellationBrackets().map((b) => b.rate);
    expect(rates).toEqual([cancellationRefundRate(8 * 24), cancellationRefundRate(5 * 24), cancellationRefundRate(48), cancellationRefundRate(10)]);
  });
  it('flags a mission within 7 days', () => {
    const now = new Date('2026-12-06T12:00:00').getTime();
    expect(isStartSoon('2026-12-12', now)).toBe(true);
    expect(isStartSoon('2026-12-20', now)).toBe(false);
  });
});

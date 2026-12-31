import { pawBreakdown, QUALITY_POINTS } from '../levels';

describe('pawBreakdown', () => {
  it('splits missions, quality and cancellations', () => {
    const b = pawBreakdown(1720, [
      { reason: 'mission_completed', points: 30 },
      { reason: 'review', points: 10 },
      { reason: 'review', points: -10 },
      { reason: 'report_liked:first_night', points: 2 },
      { reason: 'report_liked:walk_2', points: 2 },
      { reason: 'sitter_cancel', points: -50 },
    ]);
    expect(b).toEqual({ quality: 4, cancellations: -50, missions: 1766 });
  });
  it('without a ledger (demo), everything is missions', () => {
    expect(pawBreakdown(120, [])).toEqual({ missions: 120, quality: 0, cancellations: 0 });
  });
  it('keeps the approved values', () => {
    expect(QUALITY_POINTS).toMatchObject({ review5: 10, review4: 5, reviewLow: -10, reportLiked: 2, cancel: -30, cancelLate: -50, perMissionCap: 60 });
  });
});

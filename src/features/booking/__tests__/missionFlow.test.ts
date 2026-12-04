import { AUTO_END_HOURS, autoEndAt, missionStep, usesHandoverCodes } from '../missionFlow';

describe('visits and walks without hand-over codes', () => {
  it('only boarding uses the codes', () => {
    expect(usesHandoverCodes('boarding')).toBe(true);
    expect(usesHandoverCodes('homeVisits')).toBe(false);
    expect(usesHandoverCodes('dogWalking')).toBe(false);
  });

  it('the Pet Sitter starts from the first day only', () => {
    const chat = { status: 'confirmed' as const };
    expect(missionStep(chat, 'sitter', '2026-12-10', new Date(2026, 11, 9, 23))).toBe('sitter-wait-start');
    expect(missionStep(chat, 'sitter', '2026-12-10', new Date(2026, 11, 10, 6))).toBe('sitter-start');
    expect(missionStep(chat, 'owner', '2026-12-10', new Date(2026, 11, 10, 6))).toBe('owner-wait-start');
  });

  it('the Pet Sitter ends, the Owner confirms', () => {
    expect(missionStep({ status: 'in_progress' }, 'sitter', '2026-12-10')).toBe('sitter-end');
    expect(missionStep({ status: 'in_progress' }, 'owner', '2026-12-10')).toBe('owner-running');
    const asked = {
      status: 'in_progress' as const,
      endRequestedAt: '2026-12-12T18:00:00Z',
    };
    expect(missionStep(asked, 'sitter', '2026-12-10')).toBe('sitter-wait-owner');
    expect(missionStep(asked, 'owner', '2026-12-10')).toBe('owner-confirm');
    expect(missionStep({ status: 'completed' }, 'owner', '2026-12-10')).toBe('done');
  });

  it('without the Owner, the mission ends 24 hours after the Pet Sitter', () => {
    expect(AUTO_END_HOURS).toBe(24);
    expect(autoEndAt('2026-12-12T18:00:00Z').toISOString()).toBe('2026-12-13T18:00:00.000Z');
  });
});

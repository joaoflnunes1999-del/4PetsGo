import { requestStage, STAGE_BADGE } from '../labels';

describe('requestStage', () => {
  it('accepted = confirmée (waiting for payment), paid = verrouillée', () => {
    expect(requestStage('locked', false)).toBe('confirmed');
    expect(requestStage('locked', true)).toBe('locked');
    expect(STAGE_BADGE.confirmed.label).toBe('Mission confirmée');
    expect(STAGE_BADGE.locked.label).toBe('Mission verrouillée');
  });
  it('other statuses unchanged', () => {
    expect(requestStage('open', false)).toBe('open');
    expect(requestStage('cancelled', true)).toBe('cancelled');
    expect(requestStage('expired', false)).toBe('expired');
  });
});

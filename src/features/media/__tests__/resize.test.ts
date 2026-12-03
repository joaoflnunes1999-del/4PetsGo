import { fitWithin } from '../resize';

describe('photo size before upload', () => {
  it('shrinks the long side to 1600 px, keeping the shape', () => {
    expect(fitWithin(4032, 3024)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(3024, 4032)).toEqual({ width: 1200, height: 1600 });
  });
  it('never enlarges a small photo', () => {
    expect(fitWithin(1200, 900)).toBeUndefined();
    expect(fitWithin(0, 0)).toBeUndefined();
  });
});

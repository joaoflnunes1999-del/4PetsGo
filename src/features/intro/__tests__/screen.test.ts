import { applyMatrix, screenMatrix, type Point } from '../screen';

const CORNERS: [Point, Point, Point, Point] = [
  [436, 160],
  [645, 142],
  [683, 582],
  [475, 600],
];

describe('screenMatrix (window drawn on the phone of the « Le prix » page)', () => {
  it('sends each window corner onto the screen corner of the cropped picture', () => {
    const crop = { x: 60, y: 30, width: 960 };
    const m = screenMatrix(CORNERS, crop, 300, 200, 420);
    const k = 300 / 960;
    const window: Point[] = [
      [0, 0],
      [200, 0],
      [200, 420],
      [0, 420],
    ];
    window.forEach(([x, y], i) => {
      const [u, v] = applyMatrix(m, x, y);
      expect(u).toBeCloseTo((CORNERS[i][0] - crop.x) * k, 6);
      expect(v).toBeCloseTo((CORNERS[i][1] - crop.y) * k, 6);
    });
  });

  it('follows the size of the frame: half as wide, half the distances', () => {
    const crop = { x: 60, y: 30, width: 960 };
    const big = applyMatrix(screenMatrix(CORNERS, crop, 300, 200, 420), 200, 420);
    const small = applyMatrix(screenMatrix(CORNERS, crop, 150, 200, 420), 200, 420);
    expect(small[0]).toBeCloseTo(big[0] / 2, 6);
    expect(small[1]).toBeCloseTo(big[1] / 2, 6);
  });

  it('is a plain scale for a straight screen', () => {
    const m = screenMatrix(
      [
        [0, 0],
        [100, 0],
        [100, 200],
        [0, 200],
      ],
      { x: 0, y: 0, width: 100 },
      50,
      100,
      200,
    );
    expect(m[0]).toBeCloseTo(0.5, 9);
    expect(m[5]).toBeCloseTo(0.5, 9);
    expect(m[3]).toBeCloseTo(0, 9);
    expect(m[7]).toBeCloseTo(0, 9);
  });

  it('refuses corners that are not a screen', () => {
    expect(() =>
      screenMatrix(
        [
          [0, 0],
          [0, 0],
          [0, 0],
          [0, 0],
        ],
        { x: 0, y: 0, width: 100 },
        50,
        100,
        200,
      ),
    ).toThrow();
  });
});

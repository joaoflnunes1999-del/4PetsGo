/**
 * Showcase pages: the app's window drawn on the phone screen of an illustration (over-the-shoulder « Le prix » page).
 * A flat box (the window, `width` × `height`) is mapped onto the four corners of the screen in the picture by a
 * projective transform (homography), so the window follows the screen's perspective. Pure and tested.
 */

export type Point = readonly [number, number];

/** Picture crop of a page: the visible part starts at (x, y) of the picture and is `width` picture pixels wide. */
export type Crop = { x: number; y: number; width: number };

/** Solves A·q = b (8 × 8) by Gaussian elimination with partial pivoting. */
function solve(a: number[][], b: number[]): number[] {
  const n = b.length;
  const m = a.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r;
    if (Math.abs(m[p][c]) < 1e-12) throw new Error('Screen corners are degenerate');
    [m[c], m[p]] = [m[p], m[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = m[r][c] / m[c][c];
      for (let k = c; k <= n; k++) m[r][k] -= f * m[c][k];
    }
  }
  return m.map((row, i) => row[n] / row[i]);
}

/**
 * 4 × 4 matrix (column-major, as CSS `matrix3d` and React Native's `{ matrix }` read it, with the origin at the top
 * left of the window) that sends the window's corners (top left, top right, bottom right, bottom left) to `corners`,
 * given in picture pixels, once the picture is cropped by `crop` and shown `shownWidth` points wide.
 */
export function screenMatrix(corners: readonly [Point, Point, Point, Point], crop: Crop, shownWidth: number, width: number, height: number): number[] {
  const k = shownWidth / crop.width;
  const dst = corners.map(([x, y]) => [(x - crop.x) * k, (y - crop.y) * k] as const);
  const src: Point[] = [
    [0, 0],
    [width, 0],
    [width, height],
    [0, height],
  ];
  const a: number[][] = [];
  const b: number[] = [];
  src.forEach(([x, y], i) => {
    const [u, v] = dst[i];
    a.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    a.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  });
  const q = solve(a, b);
  return [q[0], q[3], 0, q[6], q[1], q[4], 0, q[7], 0, 0, 1, 0, q[2], q[5], 0, 1];
}

/** Where `matrix` sends the window point (x, y) (used by the tests). */
export function applyMatrix(matrix: number[], x: number, y: number): Point {
  const w = matrix[3] * x + matrix[7] * y + matrix[15];
  return [(matrix[0] * x + matrix[4] * y + matrix[12]) / w, (matrix[1] * x + matrix[5] * y + matrix[13]) / w];
}

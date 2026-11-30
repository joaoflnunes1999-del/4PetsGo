import { CITIES } from '@/features/sitters/cities';

import { fitRegion, nearestCity, projectPoints } from '../map';

describe('map helpers', () => {
  it('fits a region around all points with a minimum zoom', () => {
    const r = fitRegion([{ lat: 46.2, lng: 6.14 }, { lat: 46.22, lng: 6.16 }]);
    expect(r.latitude).toBeCloseTo(46.21);
    expect(r.longitude).toBeCloseTo(6.15);
    expect(r.latitudeDelta).toBeGreaterThanOrEqual(0.02);
    expect(fitRegion([{ lat: 1, lng: 1 }]).latitudeDelta).toBe(0.02);
  });
  it('projects points inside the box, north up, keeping the padding', () => {
    const pts = projectPoints(
      [
        { lat: 46.2, lng: 6.1 },
        { lat: 46.25, lng: 6.2 },
      ],
      400,
      600,
      40,
    );
    for (const p of pts) {
      expect(p.x).toBeGreaterThanOrEqual(39.9);
      expect(p.x).toBeLessThanOrEqual(360.1);
      expect(p.y).toBeGreaterThanOrEqual(39.9);
      expect(p.y).toBeLessThanOrEqual(560.1);
    }
    expect(pts[1].x).toBeGreaterThan(pts[0].x); // east is right
    expect(pts[1].y).toBeLessThan(pts[0].y); // north is up
  });
  it('finds the nearest served city', () => {
    expect(nearestCity({ lat: 46.21, lng: 6.15 }, CITIES).id).toBe('geneve');
    expect(nearestCity({ lat: 48.85, lng: 2.35 }, CITIES).id).toBe('paris');
  });
});

describe('pannable map view', () => {
  const { fitView, toScreen, panView, viewRadiusKm, areaChanged } = jest.requireActual('../map') as typeof import('../map');
  const pts = [
    { lat: 46.2, lng: 6.1 },
    { lat: 46.25, lng: 6.2 },
  ];
  it('fits points inside the box', () => {
    const v = fitView(pts, 400, 600, 40);
    for (const p of pts) {
      const s = toScreen(p, v, 400, 600);
      expect(s.x).toBeGreaterThanOrEqual(39.9);
      expect(s.x).toBeLessThanOrEqual(360.1);
    }
  });
  it('pans opposite to the drag and keeps the scale', () => {
    const v = fitView(pts, 400, 600, 40);
    const moved = panView(v, 100, 0); // drag right → look further west
    expect(moved.center.lng).toBeLessThan(v.center.lng);
    expect(moved.scale).toBe(v.scale);
    const p = toScreen(pts[0], v, 400, 600);
    const q = toScreen(pts[0], moved, 400, 600);
    expect(q.x - p.x).toBeCloseTo(100);
    const down = panView(v, 0, 50); // drag down → look further north
    expect(down.center.lat).toBeGreaterThan(v.center.lat);
  });
  it('gives a plausible visible radius', () => {
    const r = viewRadiusKm(fitView(pts, 400, 600, 40), 400, 600);
    expect(r).toBeGreaterThan(3);
    expect(r).toBeLessThan(20);
  });
  it('detects a meaningful change of area', () => {
    const a = { center: { lat: 46.2, lng: 6.1 }, radiusKm: 5 };
    expect(areaChanged(a, { center: { lat: 46.2001, lng: 6.1 }, radiusKm: 5 })).toBe(false);
    expect(areaChanged(a, { center: { lat: 46.25, lng: 6.1 }, radiusKm: 5 })).toBe(true);
    expect(areaChanged(a, { center: a.center, radiusKm: 10 })).toBe(true);
  });
});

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

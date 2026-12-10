/**
 * Pet Sitters at the same place (founder's request of 10/12/2026: two Pet Sitters at the same address must be told
 * apart): their public positions are rounded, so two neighbours, or a couple, share one point and their pins hid each
 * other. The pins of one place are spread around it in screen points, the same at every zoom: two side by side,
 * more on a circle; each keeps its own tap. Stable: ordered by id.
 */
export const PIN_GAP = 44;

export type PinOffset = { x: number; y: number };

const placeKey = (p: { lat: number; lng: number }) => `${p.lat.toFixed(4)},${p.lng.toFixed(4)}`;

export function pinOffsets(pins: { id: string; location: { lat: number; lng: number } }[], gap = PIN_GAP): Map<string, PinOffset> {
  const groups = new Map<string, string[]>();
  for (const p of pins) {
    const k = placeKey(p.location);
    groups.set(k, [...(groups.get(k) ?? []), p.id]);
  }
  const out = new Map<string, PinOffset>();
  for (const ids of groups.values()) {
    if (ids.length < 2) continue;
    const n = ids.length;
    const r = gap / 2 / Math.sin(Math.PI / n);
    [...ids].sort().forEach((id, k) => {
      const a = Math.PI + (2 * Math.PI * k) / n;
      out.set(id, { x: Math.round(r * Math.cos(a)) + 0, y: Math.round(r * Math.sin(a)) + 0 });
    });
  }
  return out;
}

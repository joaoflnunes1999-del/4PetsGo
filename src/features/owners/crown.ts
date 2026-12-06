/**
 * Owner Club "skin": a crown sitting on the rim of the circular profile photo.
 * Angle is measured clockwise from 12 o'clock (founder: ≈ 20°); the crown is tilted by the same angle.
 */
export const OWNER_CLUB_CROWN_ANGLE_DEG = 20;

export function crownPlacement(avatarSize: number, angleDeg = OWNER_CLUB_CROWN_ANGLE_DEG) {
  const r = avatarSize / 2;
  const rad = (angleDeg * Math.PI) / 180;
  const crownSize = Math.round(avatarSize * 0.46);
  // Point on the circle, then centre the crown on it.
  const cx = r + r * Math.sin(rad);
  const cy = r - r * Math.cos(rad);
  return {
    crownSize,
    left: cx - crownSize / 2,
    top: cy - crownSize / 2 - crownSize * 0.12, // lift slightly so the crown rests on the rim
    rotateDeg: angleDeg,
  };
}

/**
 * Owner Club "skin", premium version (founder's choice C, 06/12/2026, like the Pro seal): a thin gold ring around
 * the photo and a round gold medal with a white crown on its top-right rim. Sizes grow with the photo, with a floor
 * so the crown stays readable on the small tab icon.
 */
export function clubBadgePlacement(avatarSize: number) {
  const ring = Math.max(2, Math.round(avatarSize * 0.035));
  const gap = Math.max(1, Math.round(avatarSize * 0.02));
  const medal = Math.max(14, Math.round(avatarSize * 0.38));
  // The medal's centre sits on the rim, 45° clockwise from the top.
  const r = avatarSize / 2 + gap + ring / 2;
  const c = avatarSize / 2 + r * Math.SQRT1_2;
  const top = avatarSize / 2 - r * Math.SQRT1_2;
  return { ring, gap, medal, medalLeft: c - medal / 2, medalTop: top - medal / 2, crownSize: Math.round(medal * 0.56), medalBorder: Math.max(1.5, Math.round(medal * 0.08)) };
}

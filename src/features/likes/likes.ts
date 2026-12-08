/**
 * Likes on pet photos (founder's request, 02/12/2026): the owner learns who liked which photo, and how long ago.
 * Pure and tested.
 */
export type LikeActivity = {
  photoId: string;
  petId: string;
  petName: string;
  memberId: string;
  handle?: string;
  firstName: string;
  avatarPath?: string;
  createdAt: string;
  /** A like on a Pet Sitter Pro's story (their showcase likes, 08/12/2026). */
  story?: boolean;
};

export type LikeRow = {
  photo_id: string;
  pet_id: string;
  pet_name: string;
  member_id: string;
  handle: string | null;
  first_name: string;
  avatar_path: string | null;
  created_at: string;
};

export const likeFromRow = (r: LikeRow): LikeActivity => ({
  photoId: r.photo_id,
  petId: r.pet_id,
  petName: r.pet_name,
  memberId: r.member_id,
  handle: r.handle ?? undefined,
  firstName: r.first_name,
  avatarPath: r.avatar_path ?? undefined,
  createdAt: r.created_at,
});

export type ShowcaseLikeRow = {
  photo_id: string;
  kind: string;
  member_id: string;
  handle: string | null;
  first_name: string;
  avatar_path: string | null;
  created_at: string;
};

/** A like on a Pet Sitter Pro's photo or story (no pet). */
export const showcaseLikeFromRow = (r: ShowcaseLikeRow): LikeActivity => ({
  photoId: r.photo_id,
  petId: '',
  petName: '',
  memberId: r.member_id,
  handle: r.handle ?? undefined,
  firstName: r.first_name,
  avatarPath: r.avatar_path ?? undefined,
  createdAt: r.created_at,
  story: r.kind === 'story',
});

export const likeKey = (l: Pick<LikeActivity, 'photoId' | 'memberId'>) => `${l.photoId}:${l.memberId}`;

/** Likes newer than the last look (the bell's dot and the banner). */
export const unseenLikes = (likes: LikeActivity[], seenAt: string | undefined) =>
  seenAt ? likes.filter((l) => l.createdAt > seenAt) : likes;

/** "à l’instant", "il y a 5 min", "il y a 3 h", "il y a 2 j", "il y a 3 sem." (French templates, translated on display). */
export function timeAgo(iso: string, now: Date = new Date()): string {
  const minutes = Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return 'à l’instant';
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `il y a ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `il y a ${days} j`;
  return `il y a ${Math.floor(days / 7)} sem.`;
}

/** Number of likes and whether I liked, per photo, from the rows of photo_likes. */
export function likeSummary(rows: { photo_id: string; member_id: string }[], me: string | undefined) {
  const out: Record<string, { count: number; mine: boolean }> = {};
  for (const r of rows) {
    const s = (out[r.photo_id] ??= { count: 0, mine: false });
    s.count += 1;
    if (r.member_id === me) s.mine = true;
  }
  return out;
}

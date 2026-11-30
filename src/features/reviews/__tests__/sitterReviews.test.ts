import { demoReviews, DEMO_REVIEWS_SHOWN, isReviewPublished, sitterReviews } from '../sitterReviews';

const sitter = { id: 'sitter-ines', rating: 4.8, reviewCount: 40 };

describe('sitter reviews', () => {
  it('generates stable demo reviews close to the sitter rating', () => {
    const a = demoReviews(sitter);
    expect(a).toEqual(demoReviews(sitter));
    expect(a).toHaveLength(DEMO_REVIEWS_SHOWN);
    expect(a.every((r) => r.rating >= 4 && r.rating <= 5 && !!r.comment)).toBe(true);
    expect(a.filter((r) => r.rating === 5).length).toBeGreaterThan(a.length / 2);
    expect(demoReviews({ id: 'new', rating: undefined, reviewCount: 0 })).toEqual([]);
    expect(demoReviews({ id: 'few', rating: 5, reviewCount: 2 })).toHaveLength(2);
  });

  it('publishes a review once both sides reviewed or 14 days after the end', () => {
    const review = { criteria: {}, rating: 5, createdAt: '2026-11-20T10:00:00Z' };
    const end = '2026-11-20T09:00:00Z';
    expect(isReviewPublished({ reviews: { owner: review }, endedAt: end }, Date.parse('2026-11-25T00:00:00Z'))).toBe(false);
    expect(isReviewPublished({ reviews: { owner: review }, endedAt: end }, Date.parse('2026-12-05T00:00:00Z'))).toBe(true);
    expect(isReviewPublished({ reviews: { owner: review, sitter: review } })).toBe(true);
  });

  it('puts the owner’s published review first when it is the newest', () => {
    const review = { criteria: {}, rating: 4, comment: 'Parfait', createdAt: '2026-11-29T10:00:00Z' };
    const list = sitterReviews(sitter, [{ sitterId: 'sitter-ines', chat: { requestId: '4PG-AAAAAA', reviews: { owner: review, sitter: review } } }], 'Julie');
    expect(list[0]).toMatchObject({ author: 'Julie', comment: 'Parfait' });
    expect(sitterReviews(sitter, [{ sitterId: 'other', chat: { requestId: 'x', reviews: { owner: review, sitter: review } } }], 'Julie')).toHaveLength(DEMO_REVIEWS_SHOWN);
  });
});

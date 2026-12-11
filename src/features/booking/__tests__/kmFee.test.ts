import type { BookingRequest } from '@/domain/types';
import { DEMO_SITTERS } from '@/features/sitters/demoSitters';
import { requestsFromRows } from '@/features/sync/requestRows';

import { agreedPriceCents, threadKmFee } from '../negotiation';
import { quoteFor, travelFee } from '../requestPricing';

const sitter = DEMO_SITTERS[0];
const far = { lat: sitter.location.lat + 0.05, lng: sitter.location.lng };

describe('travel fee for visits and walks (10/12/2026)', () => {
  it('applies to home visits and walks, not to boarding', () => {
    const args = { country: 'FR' as const, origin: far, sitter, days: 2 };
    expect(travelFee({ ...args, service: 'dogWalking' })).toBeGreaterThan(0);
    expect(travelFee({ ...args, service: 'homeVisits' })).toBe(travelFee({ ...args, service: 'dogWalking' }));
    expect(travelFee({ ...args, service: 'boarding' })).toBe(0);
  });

  const rows = (km?: number) =>
    requestsFromRows({
      requests: [
        {
          id: '4PG-KM0001', owner_id: 'o', service: 'homeVisits', start_date: '2027-01-10', days: 2, country: 'FR', currency: 'EUR',
          floor_cents: 2000, note: null, status: 'locked', locked_sitter_id: sitter.id, locked_offer_id: 'of1', locked_at: null,
          created_at: '2027-01-01T00:00:00Z',
        },
      ],
      threads: [{ request_id: '4PG-KM0001', sitter_id: sitter.id, status: 'agreed', ...(km === undefined ? {} : { km_fee_cents: km }) }],
      offers: [
        {
          id: 'of1', seq: 1, request_id: '4PG-KM0001', sitter_id: sitter.id, by_party: 'owner', price_cents: 4000, message: null,
          created_at: '2027-01-01T00:00:00Z', expires_at: '2027-01-02T00:00:00Z', status: 'accepted',
        },
      ],
      requestPets: [],
      pets: [],
      owners: [],
    })[0] as BookingRequest;

  it('uses the fee the server fixed, in the mission price and the quote', () => {
    const r = rows(520);
    expect(threadKmFee(r, sitter.id)).toBe(520);
    expect(agreedPriceCents(r)).toBe(4520);
    const q = quoteFor({ request: r, sitter, priceCents: 4000, origin: far });
    expect(q.kmFeeCents).toBe(520);
    expect(q.subtotalCents).toBe(4520);
    expect(q.ownerFeeCents).toBe(Math.round(4520 * 0.05));
  });

  it('no fee from the server: none, never an estimate', () => {
    const r = rows();
    expect(agreedPriceCents(r)).toBe(4000);
    expect(quoteFor({ request: r, sitter, priceCents: 4000, origin: far }).kmFeeCents).toBe(0);
  });
});

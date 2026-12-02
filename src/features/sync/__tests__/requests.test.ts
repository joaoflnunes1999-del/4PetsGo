import { turnOf } from '@/features/booking/negotiation';
import { requestsFromRows, serverErrorMessage } from '../requestRows';

const R = { id: '4PG-ABC234', owner_id: 'o1', service: 'boarding' as const, start_date: '2026-12-20', days: 3, country: 'FR' as const, currency: 'EUR' as const, floor_cents: 6300, note: null, status: 'open' as const, locked_sitter_id: null, locked_offer_id: null, locked_at: null, created_at: '2026-12-01T10:00:00Z' };

describe('requests from the server', () => {
  it('builds the request with its threads, offers in order, pets and owner name', () => {
    const [req] = requestsFromRows({
      requests: [R],
      threads: [{ request_id: R.id, sitter_id: 's1', status: 'negotiating' }],
      offers: [
        { id: 'b', seq: 2, request_id: R.id, sitter_id: 's1', by_party: 'sitter', price_cents: 9000, message: null, created_at: '2026-12-01T11:00:00Z', expires_at: '2026-12-03T11:00:00Z', status: 'pending' },
        { id: 'a', seq: 1, request_id: R.id, sitter_id: 's1', by_party: 'owner', price_cents: 7000, message: 'Bonjour', created_at: '2026-12-01T10:00:00Z', expires_at: '2026-12-03T10:00:00Z', status: 'countered' },
      ],
      requestPets: [{ request_id: R.id, pet_id: 'p1' }],
      pets: [{ id: 'p1', name: 'Pistache', species: 'dog', breed_id: 'dog-beagle', weight_kg: '12.50' }],
      owners: [{ id: 'o1', first_name: 'Julie', handle: 'Julie41' }],
    });
    expect(req.threads[0].offers.map((o) => o.id)).toEqual(['a', 'b']);
    expect(turnOf(req.threads[0])).toBe('owner'); // the sitter countered: the owner answers
    expect(req).toMatchObject({ remote: true, floorCents: 6300, ownerName: 'Julie41', petIds: ['p1'] });
    expect(req.petSummaries).toEqual([{ id: 'p1', name: 'Pistache', species: 'dog', breedId: 'dog-beagle', weightKg: 12.5 }]);
  });

  it('turns server error codes into plain messages', () => {
    expect(serverErrorMessage({ message: 'BELOW_MINIMUM' })).toMatch(/prix minimum/);
    expect(serverErrorMessage({ message: 'something else' })).toMatch(/momentanément indisponible/);
  });
});

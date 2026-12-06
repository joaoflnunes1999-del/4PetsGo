import { loadsFromRequests } from '@/features/sitters/capacity';

import { agreedOffer, createRequest, NegotiationError, respond } from '../negotiation';
import {
  defaultTrialDate,
  isValidTrialDate,
  stayOfOffer,
  trialCancellation,
  trialDateRange,
  trialDays,
  trialStep,
} from '../trialNight';

const T0 = '2026-12-06T10:00:00.000Z';

const make = (trialCents = 1100) =>
  createRequest({
    id: '4PG-TRIAL1',
    ownerId: 'owner',
    petIds: ['pet1'],
    service: 'boarding',
    startDate: '2026-12-20',
    days: 3,
    country: 'FR',
    initialPrices: { a: 13000 },
    floorCents: 3000,
    trialDate: '2026-12-17',
    trialCents,
    now: T0,
  });

describe('trial night dates', () => {
  it('is 2 to 14 days before the stay, never today or before', () => {
    expect(trialDateRange('2026-12-20', '2026-12-06')).toEqual({ first: '2026-12-07', last: '2026-12-18' });
    expect(trialDateRange('2026-12-30', '2026-12-06')).toEqual({ first: '2026-12-16', last: '2026-12-28' });
    expect(trialDateRange('2026-12-08', '2026-12-06')).toBeUndefined();
    expect(trialDays('2026-12-09', '2026-12-06')).toEqual(['2026-12-07']);
    expect(isValidTrialDate('boarding', '2026-12-20', '2026-12-19', '2026-12-06')).toBe(false);
    expect(isValidTrialDate('homeVisits', '2026-12-20', '2026-12-17', '2026-12-06')).toBe(false);
    expect(isValidTrialDate('boarding', '2026-12-20', '2026-12-17', '2026-12-06')).toBe(true);
    expect(defaultTrialDate('2026-12-20', '2026-12-06')).toBe('2026-12-17');
  });
});

describe('trial night in the negotiation', () => {
  it('adds the night to the total and keeps its price apart', () => {
    const r = make();
    const o = r.threads[0].offers[0];
    expect(r.trialDate).toBe('2026-12-17');
    expect(o.priceCents).toBe(14100);
    expect(o.trialCents).toBe(1100);
    expect(stayOfOffer(o, undefined)).toBe(13000);
  });

  it('counters both prices', () => {
    const r = respond(make(), { sitterId: 'a', party: 'sitter', action: { type: 'counter', priceCents: 15000, trialCents: 1500 }, floorCents: 3000, now: T0 });
    const o = r.threads[0].offers[1];
    expect(o.priceCents).toBe(16500);
    expect(o.trialCents).toBe(1500);
  });

  it('the Pet Sitter offers the night: 0 and locked', () => {
    const r = respond(make(), { sitterId: 'a', party: 'sitter', action: { type: 'accept_free_trial' }, floorCents: 3000, now: T0 });
    expect(r.status).toBe('locked');
    expect(agreedOffer(r)).toMatchObject({ priceCents: 13000, trialCents: 0 });
    expect(r.trialDate).toBe('2026-12-17');
  });

  it('accepted without the night: no night left on the deal nor in the agenda', () => {
    const r = respond(make(), { sitterId: 'a', party: 'sitter', action: { type: 'accept_without_trial' }, floorCents: 3000, now: T0 });
    expect(agreedOffer(r)?.priceCents).toBe(13000);
    expect(agreedOffer(r)?.trialCents).toBeUndefined();
    expect(r.trialDate).toBeUndefined();
    expect(loadsFromRequests([r]).a['2026-12-17']).toBeUndefined();
  });

  it('the night blocks the agenda of the deal', () => {
    const r = respond(make(), { sitterId: 'a', party: 'sitter', action: { type: 'accept' }, floorCents: 3000, now: T0 });
    expect(loadsFromRequests([r]).a['2026-12-17']).toEqual({ boarding: true, visits: 0, walks: 0 });
  });

  it('refuses the trial actions without a trial night', () => {
    const r = createRequest({ ownerId: 'o', petIds: ['p'], service: 'boarding', startDate: '2026-12-20', days: 3, country: 'FR', initialPrices: { a: 13000 }, floorCents: 3000, now: T0 });
    expect(() => respond(r, { sitterId: 'a', party: 'sitter', action: { type: 'accept_free_trial' }, floorCents: 3000, now: T0 })).toThrow(NegotiationError);
  });
});

describe('trial night cancellation and steps', () => {
  it('before « On continue »: 100 % of the stay back, the spent night kept', () => {
    expect(trialCancellation({ priceCents: 14100, trialCents: 1100, continued: false, hoursBeforeStart: 30, hoursBeforeTrial: -20 })).toEqual({ refundCents: 13000, retainedCents: 1100 });
    // Before the night itself: the night follows the brackets too (more than 7 days: all back).
    expect(trialCancellation({ priceCents: 14100, trialCents: 1100, continued: false, hoursBeforeStart: 300, hoursBeforeTrial: 200 })).toEqual({ refundCents: 14100, retainedCents: 0 });
  });

  it('after « On continue »: the brackets on the stay', () => {
    expect(trialCancellation({ priceCents: 31000, trialCents: 1000, continued: true, hoursBeforeStart: 4 * 24, hoursBeforeTrial: -24 })).toEqual({ refundCents: 22500, retainedCents: 8500 });
  });

  it('steps of the chat card', () => {
    expect(trialStep({ date: '2026-12-17', status: 'pending', reported: false }, '2026-12-16')).toBe('before');
    expect(trialStep({ date: '2026-12-17', status: 'pending', reported: false }, '2026-12-18')).toBe('report');
    expect(trialStep({ date: '2026-12-17', status: 'pending', reported: true }, '2026-12-18')).toBe('decide');
    expect(trialStep({ date: '2026-12-17', status: 'continued', reported: true }, '2026-12-18')).toBe('continued');
  });
});

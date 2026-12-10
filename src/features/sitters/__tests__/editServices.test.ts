import type { SitterService } from '@/domain/types';
import { editedServices, servicesError } from '../editServices';

const current: SitterService[] = [
  { type: 'boarding', dailyRates: { cat: 2000 } },
  { type: 'homeVisits', dailyRates: { cat: 1800 } },
  { type: 'dogWalking', walkPrice: 1500, walkDurationsMin: [30], maxDogs: 3 },
];

test('stopping visits and walks keeps boarding as it was', () => {
  expect(editedServices(current, ['boarding'], NaN)).toEqual([current[0]]);
});

test('a new walk price replaces the old one, other walk settings kept', () => {
  expect(editedServices(current, ['dogWalking'], 2000)).toEqual([{ type: 'dogWalking', walkPrice: 2000, walkDurationsMin: [30], maxDogs: 3 }]);
});

test('turning visits on takes the boarding rates; with no daily service, the minimum', () => {
  expect(editedServices([current[0]], ['boarding', 'homeVisits'], NaN)[1]).toEqual({ type: 'homeVisits', dailyRates: { cat: 2000 } });
  expect(editedServices([current[2]], ['homeVisits', 'dogWalking'], 1500)[0]).toEqual({ type: 'homeVisits', dailyRates: {} });
  expect(editedServices([current[0]], ['dogWalking'], 1200)).toEqual([{ type: 'dogWalking', walkPrice: 1200, walkDurationsMin: [30, 60], maxDogs: 2 }]);
});

test('at least one service, and walks need a price', () => {
  expect(servicesError([], 0)).toBe('Choisissez au moins un service.');
  expect(servicesError(['dogWalking'], NaN)).toBe('Indiquez le prix d’une promenade.');
  expect(servicesError(['dogWalking'], 1500)).toBeUndefined();
  expect(servicesError(['homeVisits'], NaN)).toBeUndefined();
});

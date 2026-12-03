import type { SitterProfile } from '@/domain/types';

import { PENDING_KEY, pendingFromMetadata, pendingMetadata } from '../pendingSignup';

const sitter = {
  id: 'sitter-me', firstName: 'Liliana', handle: 'Liliana27', age: 29, photoUri: 'file:///local.jpg', avatarSeed: 1, cityId: 'geneve',
  location: { lat: 46.2, lng: 6.14 }, radiusKm: 10, bio: '', experienceYears: 2, acceptedSpecies: ['dog'], acceptedSizes: ['dogSmall'],
  services: [{ type: 'boarding', dailyRates: { dogSmall: 3000 } }], certifications: [], pawPoints: 0, completedMissions: 0, reviewCount: 0,
  identityVerified: false, unavailableDates: [],
} as unknown as SitterProfile;

describe('sign-up carried by the account', () => {
  it('keeps the Pet Sitter profile and personal details, never the local photo', () => {
    const meta = pendingMetadata({ v: 1, role: 'sitter', sitter, personal: { lastName: 'A', email: 'x@y.fr', birthDate: '1997-01-01', phone: '+41790000000' } });
    const back = pendingFromMetadata(meta);
    expect(back?.role).toBe('sitter');
    expect(back && back.role === 'sitter' && back.sitter.firstName).toBe('Liliana');
    expect(JSON.stringify(meta)).not.toContain('local.jpg');
  });
  it('keeps the Owner profile', () => {
    expect(pendingFromMetadata(pendingMetadata({ v: 1, role: 'owner', owner: { firstName: 'Julie', cityId: 'paris' } }))).toEqual({ v: 1, role: 'owner', owner: { firstName: 'Julie', cityId: 'paris' } });
  });
  it('ignores missing, foreign or broken data', () => {
    expect(pendingFromMetadata(undefined)).toBeUndefined();
    expect(pendingFromMetadata({ full_name: 'Google' })).toBeUndefined();
    expect(pendingFromMetadata({ [PENDING_KEY]: { v: 1, role: 'sitter', sitter: { firstName: 'X' } } })).toBeUndefined();
    expect(pendingFromMetadata({ [PENDING_KEY]: { v: 2, role: 'owner', owner: { firstName: 'X', cityId: 'paris' } } })).toBeUndefined();
  });
  it('gives up on a payload too big for the account (the device copy still works)', () => {
    expect(pendingMetadata({ v: 1, role: 'sitter', sitter: { ...sitter, bio: 'x'.repeat(20_000) } })).toBeUndefined();
  });
});

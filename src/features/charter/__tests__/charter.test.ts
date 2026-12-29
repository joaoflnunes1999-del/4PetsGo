import { CHARTER_RULES, CHARTER_VERSION, needsCharter } from '../charter';

describe('Pet Sitter charter', () => {
  it('asks the current version of every Pet Sitter who has not accepted it', () => {
    expect(needsCharter({})).toBe(true);
    expect(needsCharter({ charterVersion: CHARTER_VERSION - 1 })).toBe(true);
    expect(needsCharter({ charterVersion: CHARTER_VERSION })).toBe(false);
    expect(needsCharter(undefined)).toBe(false);
  });

  it('has the six commitments', () => {
    expect(CHARTER_RULES.map((r) => r.title)).toEqual(['Agenda à jour', 'Bien-être', 'Sécurité', 'Déclarations', 'Lois', 'Assurance']);
  });
});

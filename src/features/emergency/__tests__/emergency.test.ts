import { callOtherAction, emergencyText, telLink } from '../emergency';

describe('emergency', () => {
  it('writes each action in the chat, nothing for an unknown one', () => {
    expect(emergencyText('call_owner')).toBe('Urgence · le Pet Sitter appelle le propriétaire');
    expect(emergencyText('find_vet')).toBe('Urgence · recherche d’un vétérinaire de garde');
    expect(emergencyText('dance')).toBeUndefined();
    expect(emergencyText(undefined)).toBeUndefined();
  });

  it('calls the other party', () => {
    expect(callOtherAction('sitter')).toBe('call_owner');
    expect(callOtherAction('owner')).toBe('call_sitter');
  });

  it('builds tel: links from typed numbers', () => {
    expect(telLink('06 11 22 33 44')).toBe('tel:0611223344');
    expect(telLink('+41 79 123.45.67')).toBe('tel:+41791234567');
    expect(telLink('')).toBeUndefined();
    expect(telLink('appelez-moi')).toBeUndefined();
  });
});

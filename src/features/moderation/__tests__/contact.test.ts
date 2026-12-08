import { hasContact } from '../contact';

describe('hasContact', () => {
  it.each([
    'Écrivez-moi : julie.dupont@gmail.com',
    'julie arobase orange point fr',
    'julie (at) free [dot] fr',
    'Contactez-moi sur mon hotmail',
    'Appelez le 06 12 34 56 78',
    '+33 6 12 34 56 78',
    '079.123.45.67',
    '0612345678',
    'mail: paul @ yahoo . fr',
  ])('refuses %s', (t) => expect(hasContact(t)).toBe(true));

  it.each([
    'Merci @Julie41.',
    'Rendez-vous le 12/12/2026 à 8 h 30',
    'Super, 45,50 € la nuit !',
    'Moka at home, trop mignon',
    'Quelle belle photo 😍',
    '',
  ])('accepts %s', (t) => expect(hasContact(t)).toBe(false));
});

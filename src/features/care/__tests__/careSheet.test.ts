import {
  careFileError,
  careToRead,
  careFormFor,
  parseLimit,
  careFormMissing,
  careFromForm,
  careHasContent,
  careSummary,
  doseText,
  parseQuantity,
  sheetsFromJson,
  sizeText,
  unsignedPets,
  validMedication,
} from '../careSheet';

const insulin = { id: 'm1', name: 'Insuline', quantity: 8, unit: 'ui' as const, route: 'injection' as const, schedule: 'Matin et soir' };

describe('care sheet', () => {
  it('reads quantities with a comma or a dot, never zero or text', () => {
    expect(parseQuantity('1,5')).toBe(1.5);
    expect(parseQuantity(' 8 ')).toBe(8);
    expect(parseQuantity('0')).toBeUndefined();
    expect(parseQuantity('8 mg')).toBeUndefined();
    expect(parseQuantity('-2')).toBeUndefined();
    expect(parseQuantity('20000')).toBeUndefined();
  });

  it('writes the dose with its unit', () => {
    expect(doseText(insulin)).toBe('8 UI');
    expect(doseText({ quantity: 0.5, unit: 'tablet' })).toBe('0,5 comprimé');
    expect(doseText({ quantity: 2, unit: 'drop' })).toBe('2 gouttes');
  });

  it('accepts only explicit medications', () => {
    expect(validMedication(insulin)).toBe(true);
    expect(validMedication({ ...insulin, schedule: ' ' })).toBe(false);
    expect(validMedication({ ...insulin, unit: undefined })).toBe(false);
    expect(validMedication({ ...insulin, quantity: undefined })).toBe(false);
  });

  it('needs the three answers and complete parts', () => {
    const f = careFormFor(undefined);
    expect(careFormMissing(f).map(([t]) => t)).toEqual(['Répondez aux trois questions.']);
    const none = { ...f, answers: { meds: false, allergies: false, special: false } };
    expect(careFormMissing(none)).toEqual([]);
    expect(careFormMissing({ ...none, answers: { ...none.answers, meds: true } })).toHaveLength(1);
    expect(careFormMissing({ ...none, answers: { ...none.answers, meds: true }, medications: [{ ...insulin, name: '' }] })).toHaveLength(1);
    expect(careFormMissing({ ...none, answers: { ...none.answers, meds: true }, medications: [insulin] })).toEqual([]);
    expect(careFormMissing({ ...none, answers: { ...none.answers, allergies: true } }).map(([t]) => t)).toEqual(['Indiquez ses allergies.']);
  });

  it('saves « Non » as empty and drops the signature', () => {
    const empty = { vetName: ' Dr Martin ', vetPhone: '', vetAddress: '', emergencyName: '', emergencyPhone: '', emergencyLimit: '' };
    const form = { answers: { meds: false, allergies: true, special: false }, medications: [insulin], allergies: ' Poulet ', healthConditions: 'x', specialCare: 'y', ...empty };
    const care = careFromForm(form, { medications: [insulin], signedAt: '2026-12-09T10:00:00Z', vetName: 'Dr Martin' });
    expect(care).toMatchObject({ medications: [], allergies: 'Poulet', healthConditions: undefined, specialCare: undefined, signedAt: undefined, vetName: 'Dr Martin' });
    expect(care.emergencyCareLimitCents).toBeUndefined();
  });

  it('emergency part: contact complete, limit in whole units', () => {
    expect(parseLimit('300')).toBe(30000);
    expect(parseLimit('0')).toBe(0);
    expect(parseLimit('')).toBeUndefined();
    expect(parseLimit('12,5')).toBeUndefined();
    expect(parseLimit('20000')).toBeUndefined();
    const f = { ...careFormFor(undefined), answers: { meds: false, allergies: false, special: false } };
    expect(careFormMissing({ ...f, emergencyName: 'Marie' }).map(([t]) => t)).toEqual(['Complétez le contact d’urgence : nom et téléphone.']);
    expect(careFormMissing({ ...f, emergencyName: 'Marie', emergencyPhone: '+33611223344', emergencyLimit: '300' })).toEqual([]);
    expect(careFormMissing({ ...f, emergencyName: 'Marie', emergencyPhone: '0611223344' }).map(([t]) => t)).toEqual(['Vérifiez le téléphone du contact d’urgence.']);
    expect(careFormMissing({ ...f, vetPhone: '+33 0450' }).map(([t]) => t)).toEqual(['Vérifiez le téléphone du vétérinaire.']);
    // Each missing answer points to its field (the button shows it when pressed).
    expect(careFormMissing({ ...f, emergencyName: 'Marie' })[0][1]).toBe('careEmergencyPhone');
    expect(careFormMissing({ ...f, emergencyPhone: '+33611223344' })[0][1]).toBe('careEmergencyName');
    expect(careFormMissing({ ...f, emergencyLimit: 'abc' })[0][1]).toBe('careLimit');
    const back = careFormFor(careFromForm({ ...f, emergencyName: 'Marie', emergencyPhone: '+33611223344', emergencyLimit: '300' }, { medications: [] }));
    expect(back.emergencyLimit).toBe('300');
  });

  it('deduces the answers of a signed sheet only', () => {
    expect(careFormFor({ medications: [insulin], signedAt: 'x' }).answers).toEqual({ meds: true, allergies: false, special: false });
    expect(careFormFor({ medications: [] }).answers).toEqual({});
  });

  it('alerts the Pet Sitter only when there is something to see', () => {
    expect(careHasContent({ medications: [] })).toBe(false);
    expect(careHasContent({ medications: [], files: [{}] })).toBe(true);
    expect(careHasContent({ medications: [insulin] })).toBe(true);
    expect(careSummary([{ medications: [insulin], allergies: 'Poulet', files: [] }])).toEqual(['1 médicament (injection)', 'des allergies']);
    expect(careSummary([{ medications: [], files: [] }])).toEqual([]);
  });

  it('lists the care sheets the Pet Sitter still has to read', () => {
    expect(
      careToRead({
        a: { careToSee: true, status: 'confirmed' },
        b: { careToSee: true, careReadAt: 'x', status: 'confirmed' },
        c: { careToSee: false, status: 'confirmed' },
        d: { careToSee: true, status: 'completed' },
      }),
    ).toEqual(['a']);
  });

  it('lists the unsigned pets of a request', () => {
    const pets = [
      { id: 'a', care: { medications: [], signedAt: 'x' } },
      { id: 'b', care: { medications: [] } },
    ];
    expect(unsignedPets(pets, ['a', 'b']).map((p) => p.id)).toEqual(['b']);
  });

  it('checks prescriptions', () => {
    expect(careFileError({ mime: 'application/pdf', size: 1000 }, 0)).toBeUndefined();
    expect(careFileError({ mime: 'text/plain', size: 1000 }, 0)).toBeDefined();
    expect(careFileError({ mime: 'image/jpeg', size: 11 * 1024 * 1024 }, 0)).toBe('Ce fichier dépasse 10 Mo.');
    expect(careFileError({ mime: 'image/jpeg', size: 10 }, 5)).toBe('5 documents au plus.');
    expect(sizeText(1.2 * 1024 * 1024)).toBe('1,2 Mo');
    expect(sizeText(240 * 1024)).toBe('240 Ko');
  });

  it('reads the server sheets', () => {
    const s = sheetsFromJson(
      [{ pet: { id: 'p', name: 'Moka' }, medications: [insulin], allergies: null, files: [{ id: 'f', path: 'u/p/f.pdf', name: 'o.pdf', mime: 'application/pdf', size: 9 }], signed_at: 'x' }],
      { 'u/p/f.pdf': 'https://signed' },
    );
    expect(s[0]).toMatchObject({ petId: 'p', petName: 'Moka', allergies: undefined, signedAt: 'x' });
    expect(s[0].files[0].url).toBe('https://signed');
    expect(sheetsFromJson(null)).toEqual([]);
  });
});

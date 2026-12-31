import { currentDocument, daysLeft, expiryState, parseExpiry, verifiedLevel, type ProDocument } from '../documents';

const doc = (p: Partial<ProDocument>): ProDocument => ({
  id: 'd', kind: 'insurance', fileName: 'rc.pdf', expiresOn: '2027-06-30', status: 'pending', replaced: false, createdAt: '2026-12-31T10:00:00Z', ...p,
});

describe('professional documents', () => {
  it('badge: professional with both documents, business alone otherwise', () => {
    expect(verifiedLevel({}, '2026-12-31')).toBeNull();
    expect(verifiedLevel({ documentsVerifiedUntil: '2027-06-30' }, '2026-12-31')).toBeNull();
    expect(verifiedLevel({ businessVerifiedAt: 'x' }, '2026-12-31')).toBe('business');
    expect(verifiedLevel({ businessVerifiedAt: 'x', documentsVerifiedUntil: '2027-06-30' }, '2026-12-31')).toBe('professional');
    expect(verifiedLevel({ businessVerifiedAt: 'x', documentsVerifiedUntil: '2026-12-30' }, '2026-12-31')).toBe('business');
  });

  it('shows the newest document not replaced', () => {
    const docs = [doc({ id: 'a' }), doc({ id: 'b', createdAt: '2027-01-02T00:00:00Z' }), doc({ id: 'c', createdAt: '2027-02-01T00:00:00Z', replaced: true }), doc({ id: 'q', kind: 'qualification' })];
    expect(currentDocument(docs, 'insurance')?.id).toBe('b');
    expect(currentDocument(docs, 'qualification')?.id).toBe('q');
    expect(currentDocument([], 'insurance')).toBeUndefined();
  });

  it('reminds 30 and 7 days before the end', () => {
    expect(daysLeft('2027-01-30', '2026-12-31')).toBe(30);
    expect(expiryState('2027-03-01', '2026-12-31')).toBe('ok');
    expect(expiryState('2027-01-30', '2026-12-31')).toBe('soon');
    expect(expiryState('2027-01-07', '2026-12-31')).toBe('urgent');
    expect(expiryState('2026-12-30', '2026-12-31')).toBe('expired');
  });

  it('reads a typed expiry date', () => {
    expect(parseExpiry('31/12/2027', '2026-12-31')).toBe('2027-12-31');
    expect(parseExpiry('1.2.2027', '2026-12-31')).toBe('2027-02-01');
    expect(parseExpiry('31/02/2027', '2026-12-31')).toBeUndefined();
    expect(parseExpiry('30/12/2026', '2026-12-31')).toBeUndefined();
    expect(parseExpiry('01/01/2037', '2026-12-31')).toBeUndefined();
    expect(parseExpiry('demain', '2026-12-31')).toBeUndefined();
  });
});

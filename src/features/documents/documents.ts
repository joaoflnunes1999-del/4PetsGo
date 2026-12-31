/**
 * Professional documents (legal review, block B2, mock-up approved by the founder on 31/12/2026): civil liability
 * insurance and qualification (ACACED or equivalent), each with an expiry date, validated by 4PetsGo. The badge
 * « Professionnel vérifié » needs the business verified AND both documents validated and valid
 * (`documents_verified_until`, server); the business alone keeps « Entreprise vérifiée ».
 */
export type DocumentKind = 'insurance' | 'qualification';
export const DOCUMENT_KINDS: DocumentKind[] = ['insurance', 'qualification'];
export const DOCUMENT_LABELS: Record<DocumentKind, string> = { insurance: 'Assurance RC', qualification: 'Qualification' };
export const DOCUMENT_HINTS: Record<DocumentKind, string> = {
  insurance: 'Responsabilité civile qui couvre la garde',
  qualification: 'ACACED ou équivalent',
};

export type ProDocument = {
  id: string;
  kind: DocumentKind;
  fileName: string;
  expiresOn: string; // YYYY-MM-DD
  status: 'pending' | 'validated' | 'refused';
  refusalReason?: string;
  replaced: boolean;
  createdAt: string;
};

export type VerifiedLevel = 'professional' | 'business' | null;

/** « Professionnel vérifié » (business + both documents valid today), « Entreprise vérifiée » (business only), or none. */
export function verifiedLevel(s: { businessVerifiedAt?: string; documentsVerifiedUntil?: string }, today: string): VerifiedLevel {
  if (!s.businessVerifiedAt) return null;
  return s.documentsVerifiedUntil && s.documentsVerifiedUntil >= today ? 'professional' : 'business';
}

/** The document shown for a kind: the newest not replaced. */
export function currentDocument(docs: ProDocument[], kind: DocumentKind): ProDocument | undefined {
  return docs
    .filter((d) => d.kind === kind && !d.replaced)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
}

/** Whole days from `today` to `expiresOn` (negative once past). */
export function daysLeft(expiresOn: string, today: string): number {
  return Math.round((Date.parse(`${expiresOn}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);
}

/** In-app reminder 30 days and 7 days before the end: « soon » from 30 days, « urgent » from 7, « expired » after. */
export function expiryState(expiresOn: string, today: string): 'ok' | 'soon' | 'urgent' | 'expired' {
  const n = daysLeft(expiresOn, today);
  return n < 0 ? 'expired' : n <= 7 ? 'urgent' : n <= 30 ? 'soon' : 'ok';
}

/** A typed date « 31/12/2027 » → « 2027-12-31 », from today up to 10 years; otherwise undefined. */
export function parseExpiry(text: string, today: string): string | undefined {
  const m = /^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/.exec(text.trim());
  if (!m) return undefined;
  const iso = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== iso) return undefined;
  const max = `${Number(today.slice(0, 4)) + 10}${today.slice(4)}`;
  return iso >= today && iso <= max ? iso : undefined;
}

/**
 * The care sheet (founder's request of 09/12/2026): filled in and signed by the Owner when the pet is created.
 * Three yes / no questions (medications, allergies, special care); each medication is explicit (name, quantity,
 * unit, route, when) and checked again by the server (`private.valid_medications`). The signature itself is the
 * server's (`sign_pet_care`): any later change of the sheet or of its prescriptions asks for a new one.
 */
import type { CareFile, Currency, Medication, MedRoute, MedUnit, PetProfile } from '@/domain/types';
import { isE164 } from '@/features/account/signup';
import { formatMoney } from '@/features/pricing/pricing';

/** Version of the attestation text the Owner reads before signing (kept with each proof on the server). */
export const ATTESTATION_VERSION = 'care-2026-12-09';

export const MED_UNITS: { value: MedUnit; label: string }[] = [
  { value: 'mg', label: 'mg' },
  { value: 'ml', label: 'ml' },
  { value: 'ui', label: 'UI' },
  { value: 'tablet', label: 'comprimé' },
  { value: 'drop', label: 'goutte' },
];
export const MED_ROUTES: { value: MedRoute; label: string; short: string }[] = [
  { value: 'oral', label: 'Par la bouche', short: 'par la bouche' },
  { value: 'injection', label: 'Injection', short: 'injection' },
  { value: 'skin', label: 'Sur la peau', short: 'sur la peau' },
  { value: 'other', label: 'Autre', short: 'autre' },
];

export const MAX_MEDS = 20;
export const MAX_CARE_FILES = 5;
export const MAX_CARE_FILE_BYTES = 10 * 1024 * 1024;
export const CARE_FILE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf'];

/** « 1,5 » or « 1.5 » → 1.5; anything else (empty, 0, negative, letters, over 10 000) → undefined. */
export function parseQuantity(text: string): number | undefined {
  const t = text.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(t)) return undefined;
  const n = Number(t);
  return n > 0 && n <= 10000 ? n : undefined;
}

/** 1.5 → « 1,5 » (French decimal comma, as typed). */
export const formatQuantity = (n: number) => String(n).replace('.', ',');

/** A medication the server accepts. */
export function validMedication(m: Partial<Medication>): m is Medication {
  return (
    !!m.name?.trim() &&
    m.name.trim().length <= 100 &&
    typeof m.quantity === 'number' &&
    m.quantity > 0 &&
    m.quantity <= 10000 &&
    MED_UNITS.some((u) => u.value === m.unit) &&
    MED_ROUTES.some((r) => r.value === m.route) &&
    !!m.schedule?.trim() &&
    m.schedule.trim().length <= 200
  );
}

/** « 8 UI », « 2 comprimés » (whole patterns, translated on display). */
export function doseText(m: Pick<Medication, 'quantity' | 'unit'>): string {
  const q = formatQuantity(m.quantity);
  if (m.unit === 'tablet') return m.quantity > 1 ? `${q} comprimés` : `${q} comprimé`;
  if (m.unit === 'drop') return m.quantity > 1 ? `${q} gouttes` : `${q} goutte`;
  return `${q} ${m.unit === 'ui' ? 'UI' : m.unit}`;
}
export const routeText = (r: MedRoute) => MED_ROUTES.find((x) => x.value === r)?.short ?? r;

/** The yes / no answers of the form. Undefined = not answered yet. */
export type CareAnswers = { meds?: boolean; allergies?: boolean; special?: boolean };

export type CareForm = {
  answers: CareAnswers;
  medications: Partial<Medication>[];
  allergies: string;
  healthConditions: string;
  specialCare: string;
  /** Emergency part (B7): usual vet, someone to call, urgent care allowed up to this amount (whole units, as typed). */
  vetName: string;
  vetPhone: string;
  vetAddress: string;
  emergencyName: string;
  emergencyPhone: string;
  emergencyLimit: string;
};

/** « 300 » → 30 000 cents; « 0 » → 0 (always reach me first); anything else → undefined. At most 10 000. */
export function parseLimit(text: string): number | undefined {
  const t = text.trim();
  if (!/^\d{1,5}$/.test(t)) return undefined;
  const n = Number(t);
  return n <= 10000 ? n * 100 : undefined;
}

/** The form for a pet: answers deduced from a sheet already signed, unanswered otherwise. */
export function careFormFor(care: PetProfile['care'] | undefined): CareForm {
  const c = care ?? { medications: [] };
  const signed = !!c.signedAt;
  return {
    answers: signed
      ? { meds: c.medications.length > 0, allergies: !!c.allergies, special: !!(c.specialCare || c.healthConditions) }
      : {},
    medications: c.medications.map((m) => ({ ...m })),
    allergies: c.allergies ?? '',
    healthConditions: c.healthConditions ?? '',
    specialCare: c.specialCare ?? '',
    vetName: c.vetName ?? '',
    vetPhone: c.vetPhone ?? '',
    vetAddress: c.vetAddress ?? '',
    emergencyName: c.emergencyName ?? '',
    emergencyPhone: c.emergencyPhone ?? '',
    emergencyLimit: c.emergencyCareLimitCents === undefined ? '' : String(Math.round(c.emergencyCareLimitCents / 100)),
  };
}

/** What still blocks « Relire et signer » (empty = ready), each with the field to show (`RevealTarget` id). */
export function careFormMissing(f: CareForm): [string, string][] {
  const out: [string, string][] = [];
  const unanswered = f.answers.meds === undefined ? 'careMeds' : f.answers.allergies === undefined ? 'careAllergies' : f.answers.special === undefined ? 'careSpecial' : undefined;
  if (unanswered) out.push(['Répondez aux trois questions.', unanswered]);
  if (f.answers.meds) {
    if (!f.medications.length) out.push(['Ajoutez au moins un médicament, ou répondez « Non, aucun ».', 'careMedList']);
    else if (!f.medications.every(validMedication)) out.push(['Complétez chaque médicament : nom, quantité, unité, comment et quand.', 'careMedList']);
  }
  if (f.answers.allergies && !f.allergies.trim()) out.push(['Indiquez ses allergies.', 'careAllergiesText']);
  if (f.answers.special && !f.specialCare.trim() && !f.healthConditions.trim()) out.push(['Décrivez ses soins particuliers.', 'careSpecialText']);
  if (!!f.emergencyName.trim() !== !!f.emergencyPhone.trim()) {
    out.push(['Complétez le contact d’urgence : nom et téléphone.', f.emergencyName.trim() ? 'careEmergencyPhone' : 'careEmergencyName']);
  }
  if (f.vetPhone.trim() && !isE164(f.vetPhone)) out.push(['Vérifiez le téléphone du vétérinaire.', 'careVetPhone']);
  if (f.emergencyPhone.trim() && !isE164(f.emergencyPhone)) out.push(['Vérifiez le téléphone du contact d’urgence.', 'careEmergencyPhone']);
  if (f.emergencyLimit.trim() && parseLimit(f.emergencyLimit) === undefined) out.push(['Montant des soins urgents : un nombre entier, 10 000 au plus.', 'careLimit']);
  return out;
}

/** The sheet to save: « Non » empties its part, so a « Non, aucun » is exactly what is signed. */
export function careFromForm(f: CareForm, care: PetProfile['care']): PetProfile['care'] {
  return {
    ...care,
    medications: f.answers.meds ? f.medications.filter(validMedication).map((m) => ({ ...m, name: m.name.trim(), schedule: m.schedule.trim() })) : [],
    allergies: f.answers.allergies ? f.allergies.trim() || undefined : undefined,
    healthConditions: f.answers.special ? f.healthConditions.trim() || undefined : undefined,
    specialCare: f.answers.special ? f.specialCare.trim() || undefined : undefined,
    vetName: f.vetName.trim() || undefined,
    vetPhone: f.vetPhone.trim() || undefined,
    vetAddress: f.vetAddress.trim() || undefined,
    emergencyName: f.emergencyName.trim() || undefined,
    emergencyPhone: f.emergencyPhone.trim() || undefined,
    emergencyCareLimitCents: parseLimit(f.emergencyLimit),
    signedAt: undefined,
  };
}

/** Something the Pet Sitter must look at (otherwise, no alert: founder's answer of 09/12/2026). */
export function careHasContent(c: Pick<PetProfile['care'], 'medications' | 'allergies' | 'healthConditions' | 'specialCare'> & { files?: unknown[] }): boolean {
  return c.medications.length > 0 || !!c.allergies || !!c.healthConditions || !!c.specialCare || (c.files?.length ?? 0) > 0;
}

export const careSigned = (pet: Pick<PetProfile, 'care'>) => !!pet.care?.signedAt;

/** Pets of a request whose sheet is not signed yet (the request waits for them). */
export const unsignedPets = <P extends Pick<PetProfile, 'care' | 'id'>>(pets: P[], ids: string[]) =>
  pets.filter((p) => ids.includes(p.id) && !careSigned(p));

/** A file the Owner picked: refused when too big, of another type, or one too many. */
export function careFileError(file: Pick<CareFile, 'mime' | 'size'>, count: number): string | undefined {
  if (count >= MAX_CARE_FILES) return '5 documents au plus.';
  if (!CARE_FILE_TYPES.includes(file.mime)) return 'Choisissez une photo ou un PDF.';
  if (file.size > MAX_CARE_FILE_BYTES) return 'Ce fichier dépasse 10 Mo.';
  return undefined;
}

/** « 1,2 Mo », « 240 Ko ». */
export function sizeText(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${formatQuantity(Math.round((bytes / 1024 / 1024) * 10) / 10)} Mo`;
  return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
}

/** The sheet as the Pet Sitter of a mission reads it (`mission_care_sheets`). */
export type MissionCareSheet = {
  petId: string;
  petName: string;
  medications: Medication[];
  allergies?: string;
  healthConditions?: string;
  specialCare?: string;
  vetName?: string;
  vetPhone?: string;
  vetAddress?: string;
  emergencyName?: string;
  emergencyPhone?: string;
  emergencyCareLimitCents?: number;
  files: (CareFile & { url?: string })[];
  signedAt?: string;
};

type SheetJson = {
  pet?: { id?: string; name?: string };
  medications?: Medication[];
  allergies?: string | null;
  health_conditions?: string | null;
  special_care?: string | null;
  vet_name?: string | null;
  vet_phone?: string | null;
  vet_address?: string | null;
  emergency_name?: string | null;
  emergency_phone?: string | null;
  emergency_care_limit_cents?: number | null;
  files?: { id: string; path: string; name: string; mime: string; size: number }[];
  signed_at?: string | null;
};

export function sheetsFromJson(json: unknown, urls: Record<string, string> = {}): MissionCareSheet[] {
  const list = Array.isArray(json) ? (json as SheetJson[]) : [];
  return list.map((s) => ({
    petId: s.pet?.id ?? '',
    petName: s.pet?.name ?? '',
    medications: s.medications ?? [],
    allergies: s.allergies ?? undefined,
    healthConditions: s.health_conditions ?? undefined,
    specialCare: s.special_care ?? undefined,
    vetName: s.vet_name ?? undefined,
    vetPhone: s.vet_phone ?? undefined,
    vetAddress: s.vet_address ?? undefined,
    emergencyName: s.emergency_name ?? undefined,
    emergencyPhone: s.emergency_phone ?? undefined,
    emergencyCareLimitCents: s.emergency_care_limit_cents ?? undefined,
    files: (s.files ?? []).map((f) => ({ id: f.id, path: f.path, name: f.name, mime: f.mime, size: f.size, url: urls[f.path] })),
    signedAt: s.signed_at ?? undefined,
  }));
}

/** « 1 médicament (injection) », « 2 médicaments, des allergies » — the Pet Sitter's alert. */
export function careSummary(sheets: Pick<MissionCareSheet, 'medications' | 'allergies' | 'healthConditions' | 'specialCare' | 'files'>[]): string[] {
  const meds = sheets.flatMap((s) => s.medications);
  const parts: string[] = [];
  if (meds.length === 1) parts.push(`1 médicament (${routeText(meds[0].route)})`);
  else if (meds.length > 1) parts.push(`${meds.length} médicaments`);
  if (sheets.some((s) => s.allergies)) parts.push('des allergies');
  if (sheets.some((s) => s.specialCare || s.healthConditions)) parts.push('des soins particuliers');
  if (!meds.length && sheets.some((s) => s.files.length)) parts.push('une ordonnance');
  return parts;
}

/** The chat line the Owner sees once the Pet Sitter has read the sheet. */
export const careReadText = (handle?: string) => (handle ? `@${handle} a lu la fiche de soins` : 'Le Pet Sitter a lu la fiche de soins');

/** Pet Sitter: the missions whose care sheet holds something to see and is not read yet (bell, banner). */
export function careToRead(chats: Record<string, { careToSee?: boolean; careReadAt?: string; status: string }>): string[] {
  return Object.entries(chats)
    .filter(([, c]) => c.careToSee && !c.careReadAt && c.status !== 'completed')
    .map(([id]) => id);
}

/** What the Owner allowed for urgent care when unreachable (signed sheet). `t` is the translator; undefined = not given. */
export function emergencyLimitText(cents: number | undefined, currency: Currency, t: (s: string) => string): string | undefined {
  if (cents === undefined) return undefined;
  if (cents === 0) return t('Toujours joindre le propriétaire d’abord');
  return t('Autorisés jusqu’à {0} si le propriétaire ne répond pas').replace('{0}', formatMoney(cents, currency));
}

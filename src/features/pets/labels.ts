import type { PetProfile } from '@/domain/types';

export const ENERGY: Record<NonNullable<PetProfile['personality']['energy']>, string> = {
  low: 'Calme',
  medium: 'Modérée',
  high: 'Très énergique',
};

export const PERSONALITY_TRAITS = [
  'Affectueux',
  'Joueur',
  'Curieux',
  'Calme',
  'Indépendant',
  'Timide',
  'Sociable',
  'Protecteur',
  'Gourmand',
  'Câlin',
  'Têtu',
  'Sensible au bruit',
] as const;

/** "Labrador, 28 kg": the breed (already translated) and the weight, shown in brackets after a pet's name. */
export function petDetails(breedName: string, weightKg?: number): string {
  const weight = weightKg ? `${String(weightKg).replace('.', ',')} kg` : '';
  return [breedName, weight].filter(Boolean).join(', ');
}

/**
 * Informations fiscales (DAC7, 29/12/2026): the tax number goes to the Edge Function verify-business, which checks it
 * with the European Commission (TIN on Europa) and records it. Without a Supabase project (demo, E2E): kept on the device.
 */
import { supabase } from './supabase';

export type TaxSave = 'valid' | 'invalid' | 'unavailable';

export async function saveTaxNumber(tin: string): Promise<TaxSave> {
  if (!supabase) return 'valid';
  const { data, error } = await supabase.functions.invoke('verify-business', { body: { action: 'tax', tin } });
  if (error) {
    console.warn('verify-business tax', error.message);
    return 'unavailable';
  }
  return (data as { valid?: boolean })?.valid ? 'valid' : 'invalid';
}

/**
 * « Nuit d'essai » (founder's decision of 06/12/2026), boarding only. Mirrors private.check_trial and the
 * cancellation rules of private.cancel_mission_as (SQL):
 *  - the night is 2 to 14 days before the stay, never today or in the past;
 *  - its price is ≥ 0 (0 = « Gratuite », the Pet Sitter « offers » it); offers.priceCents stays the total;
 *  - until the Owner confirms the night went well (09/12/2026; « On continue » before), the Owner who cancels gets 100 % of the stay back and the night stays paid once it has
 *    begun; after that, the usual brackets apply to the stay.
 */
import type { Offer, ServiceType } from '@/domain/types';
import { stayCents } from '@/features/extras/extras';
import type { ExtraPrices, RequestExtra } from '@/features/extras/extras';

import { cancellationRefundRate } from './cancellation';

export const TRIAL_MIN_DAYS_BEFORE = 2;
export const TRIAL_MAX_DAYS_BEFORE = 14;
export const TRIAL_MAX_CENTS = 100_000;

const DAY = 86_400_000;
const toTime = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
const toIso = (t: number) => new Date(t).toISOString().slice(0, 10);
export const addDaysIso = (iso: string, n: number) => toIso(toTime(iso) + n * DAY);

/** The days a trial night can take for a stay starting on `startDate` (today: YYYY-MM-DD), or undefined. */
export function trialDateRange(startDate: string, today: string): { first: string; last: string } | undefined {
  const first = toIso(Math.max(toTime(startDate) - TRIAL_MAX_DAYS_BEFORE * DAY, toTime(today) + DAY));
  const last = addDaysIso(startDate, -TRIAL_MIN_DAYS_BEFORE);
  return first <= last ? { first, last } : undefined;
}

export function isValidTrialDate(service: ServiceType, startDate: string, trialDate: string, today: string): boolean {
  if (service !== 'boarding') return false;
  const r = trialDateRange(startDate, today);
  return !!r && trialDate >= r.first && trialDate <= r.last;
}

/** A sensible first choice: 3 days before the stay, within the range. */
export function defaultTrialDate(startDate: string, today: string): string | undefined {
  const r = trialDateRange(startDate, today);
  if (!r) return undefined;
  const pick = addDaysIso(startDate, -3);
  return pick < r.first ? r.first : pick > r.last ? r.last : pick;
}

/** Every day of the range (for the picker). */
export function trialDays(startDate: string, today: string): string[] {
  const r = trialDateRange(startDate, today);
  if (!r) return [];
  const out: string[] = [];
  for (let d = r.first; d <= r.last; d = addDaysIso(d, 1)) out.push(d);
  return out;
}

/** The stay alone: the total minus the extras and the trial night. */
export function stayOfOffer(offer: Pick<Offer, 'priceCents' | 'extraPrices' | 'trialCents'>, extras: RequestExtra[] | undefined): number {
  return stayCents(offer.priceCents - (offer.trialCents ?? 0), extras, offer.extraPrices as ExtraPrices | undefined);
}

/** What the Owner gets back when cancelling a paid mission with a trial night (service price only, fee apart). */
export function trialCancellation(a: {
  priceCents: number;
  trialCents: number;
  /** The Owner confirmed the night went well (or the stay has begun). */
  continued: boolean;
  hoursBeforeStart: number;
  hoursBeforeTrial: number;
  /** Paid as an Owner Club member: 100 % up to 24 h before, then 25 %. */
  ownerClub?: boolean;
}): { refundCents: number; retainedCents: number } {
  const stay = a.priceCents - a.trialCents;
  const stayRate = a.continued ? cancellationRefundRate(a.hoursBeforeStart, a.ownerClub) : 1;
  const trialRate = a.trialCents === 0 ? 1 : a.hoursBeforeTrial <= 0 ? 0 : cancellationRefundRate(a.hoursBeforeTrial, a.ownerClub);
  const retained = stay - Math.round(stay * stayRate) + (a.trialCents - Math.round(a.trialCents * trialRate));
  return { refundCents: a.priceCents - retained, retainedCents: retained };
}

export type TrialStep = 'before' | 'report' | 'decide' | 'continued';

/** Where the trial night stands, for the chat card. */
export function trialStep(t: { date: string; status: 'pending' | 'continued'; reported: boolean }, today: string): TrialStep {
  if (t.status === 'continued') return 'continued';
  if (today < t.date) return 'before';
  return t.reported ? 'decide' : 'report';
}

export type TrialSlept = 'well' | 'some' | 'badly';
export type TrialAte = 'all' | 'some' | 'nothing';
export type TrialMood = 'calm' | 'playful' | 'anxious' | 'adapting';

export const TRIAL_SLEPT_LABELS: Record<TrialSlept, string> = { well: 'Toute la nuit', some: 'Un peu réveillé', badly: 'Nuit difficile' };
export const TRIAL_ATE_LABELS: Record<TrialAte, string> = { all: 'Tout mangé', some: 'Un peu', nothing: 'Rien mangé' };
export const TRIAL_MOOD_LABELS: Record<TrialMood, string> = { calm: 'Calme', playful: 'Joueur', anxious: 'Anxieux', adapting: 'S’adapte' };

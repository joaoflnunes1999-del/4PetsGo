/**
 * Pet Sitter statistics (founder's request, 03/12/2026): the funnel search → profile → request → mission, how fast
 * they answer, their price against their area, their ratings, and tips to do better. Numbers come from the server
 * (`public.my_sitter_stats`); this file only reads them. Amounts are in cents, commission already taken off for
 * earnings, as everywhere the Pet Sitter looks.
 */
import type { ServiceType } from '@/domain/types';

export type StatsPeriod = 7 | 30 | 90;
export const STATS_PERIODS: StatsPeriod[] = [7, 30, 90];

export type SitterStats = {
  days: StatsPeriod;
  /** 4PetsGo Pro: the full set. Free Pet Sitters get the 7-day funnel totals only (server: PRO_REQUIRED otherwise). */
  pro: boolean;
  /** Pro: requests sent to other Pet Sitters within 25 km in the last 7 days (the demand in their area). */
  areaRequests: number | null;
  impressions: number;
  impressionsBefore: number;
  profileViews: number;
  profileViewsBefore: number;
  requests: number;
  requestsBefore: number;
  answered: number;
  medianAnswerMinutes: number | null;
  agreed: number;
  completed: number;
  cancelledByMe: number;
  earnings: { month: string; currency: string; cents: number }[];
  prices: { service: ServiceType; currency: string; mineCents: number; areaCents: number | null }[];
  ratings: { count: number; care: number | null; communication: number | null; punctuality: number | null; overall: number | null };
  clients: number;
  returningClients: number;
};

/** Share in whole percent, or undefined when there is nothing to divide. */
export const rate = (part: number, whole: number): number | undefined => (whole > 0 ? Math.round((part / whole) * 100) : undefined);

/** Change against the period before, in whole percent; undefined without a previous number. */
export const trend = (now: number, before: number): number | undefined => (before > 0 ? Math.round(((now - before) / before) * 100) : undefined);

export type FunnelStep = { key: 'impressions' | 'profileViews' | 'requests' | 'agreed' | 'completed'; label: string; value: number; rate?: number };

/** Each step with the share of the step before that reached it. */
export function funnel(s: SitterStats): FunnelStep[] {
  const steps: FunnelStep[] = [
    { key: 'impressions', label: 'Apparitions dans les recherches', value: s.impressions },
    { key: 'profileViews', label: 'Visites de votre profil', value: s.profileViews },
    { key: 'requests', label: 'Demandes reçues', value: s.requests },
    { key: 'agreed', label: 'Missions acceptées', value: s.agreed },
    { key: 'completed', label: 'Missions terminées', value: s.completed },
  ];
  return steps.map((step, i) => (i === 0 ? step : { ...step, rate: rate(step.value, steps[i - 1].value) }));
}

/** « 25 min », « 3 h », « 2 j » (French, translated at display). */
export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${Math.max(1, Math.round(minutes))} min`;
  if (minutes < 48 * 60) return `${Math.round(minutes / 60)} h`;
  return `${Math.round(minutes / 1440)} j`;
}

export type StatTip = { id: string; icon: string; title: string; body: string };

/** What the Pet Sitter could do better, most useful first (at most 4). */
export function statTips(s: SitterStats, profile: { photoUri?: string; bio?: string; servicesCount: number }): StatTip[] {
  const tips: StatTip[] = [];
  if (!profile.photoUri)
    tips.push({ id: 'photo', icon: 'camera', title: 'Ajoutez une photo de profil', body: 'Un visage souriant inspire confiance : c’est la première chose que voient les propriétaires.' });
  if ((profile.bio ?? '').trim().length < 120)
    tips.push({ id: 'bio', icon: 'edit-3', title: 'Complétez votre présentation', body: 'Parlez de votre expérience, de votre logement et de vos habitudes avec les animaux.' });
  if (s.impressions === 0)
    tips.push({ id: 'unseen', icon: 'search', title: 'Vous n’apparaissez dans aucune recherche', body: 'Vérifiez vos services, les animaux acceptés et vos disponibilités dans l’agenda.' });
  const viewRate = rate(s.profileViews, s.impressions);
  if (s.impressions >= 20 && viewRate !== undefined && viewRate < 10)
    tips.push({ id: 'views', icon: 'eye', title: 'On vous voit, mais on ouvre peu votre profil', body: 'Une photo nette et souriante et une bonne note font la différence dans la liste.' });
  const requestRate = rate(s.requests, s.profileViews);
  if (s.profileViews >= 10 && requestRate !== undefined && requestRate < 5)
    tips.push({ id: 'requests', icon: 'message-square', title: 'Beaucoup de visites, peu de demandes', body: 'Précisez vos services, votre logement et vos disponibilités pour rassurer les propriétaires.' });
  const answerRate = rate(s.answered, s.requests);
  if (s.requests >= 3 && answerRate !== undefined && answerRate < 80)
    tips.push({ id: 'answer', icon: 'corner-up-left', title: 'Répondez à chaque demande', body: 'Même pour refuser : un propriétaire sans réponse ne revient pas.' });
  if (s.medianAnswerMinutes !== null && s.medianAnswerMinutes > 120)
    tips.push({ id: 'speed', icon: 'clock', title: 'Répondez plus vite', body: 'Les propriétaires choisissent souvent le premier qui répond : visez moins d’une heure.' });
  for (const p of s.prices) {
    if (!p.areaCents) continue;
    const gap = Math.round(((p.mineCents - p.areaCents) / p.areaCents) * 100);
    if (gap >= 20)
      tips.push({ id: `price-${p.service}`, icon: 'trending-up', title: `Votre prix est ${gap} % au-dessus de votre zone`, body: 'Si les demandes n’aboutissent pas, une contre-proposition plus proche peut aider.' });
    else if (gap <= -20)
      tips.push({ id: `price-${p.service}`, icon: 'trending-down', title: `Votre prix est ${-gap} % en dessous de votre zone`, body: 'Avec de bons avis, vous pouvez proposer un peu plus.' });
  }
  if (s.cancelledByMe > 0)
    tips.push({ id: 'cancel', icon: 'alert-triangle', title: 'Évitez d’annuler', body: 'Chaque annulation de votre part pèse sur la confiance des propriétaires.' });
  const weakest = (['care', 'communication', 'punctuality'] as const)
    .map((k) => ({ k, v: s.ratings[k] }))
    .filter((c): c is { k: 'care' | 'communication' | 'punctuality'; v: number } => c.v !== null)
    .sort((a, b) => a.v - b.v)[0];
  if (s.ratings.count >= 3 && weakest && weakest.v < 4.5)
    tips.push({ id: 'rating', icon: 'star', title: WEAKEST_TITLE[weakest.k], body: 'C’est votre note la plus basse dans les avis des propriétaires.' });
  if (profile.servicesCount < 2 && tips.length < 4)
    tips.push({ id: 'services', icon: 'plus-circle', title: 'Proposez un autre service', body: 'Visites ou promenades : plus de services, plus de recherches où vous apparaissez.' });
  return tips.slice(0, 4);
}

const WEAKEST_TITLE = {
  care: 'Point à travailler : les soins',
  communication: 'Point à travailler : la communication',
  punctuality: 'Point à travailler : la ponctualité',
} as const;

export const CRITERIA = { care: 'Soins', communication: 'Communication', punctuality: 'Ponctualité', overall: 'Expérience générale' } as const;

/** The last six months, oldest first, with 0 where nothing was earned (one currency: the most used). */
export function monthlyEarnings(s: SitterStats, now = new Date()): { month: string; cents: number; currency: string }[] {
  const byCurrency = new Map<string, number>();
  s.earnings.forEach((e) => byCurrency.set(e.currency, (byCurrency.get(e.currency) ?? 0) + e.cents));
  const currency = [...byCurrency.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
  return Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5 + i, 1));
    const month = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    const cents = s.earnings.filter((e) => e.month === month && e.currency === currency).reduce((a, e) => a + e.cents, 0);
    return { month, cents, currency };
  });
}

/** Stats from the server's JSON, with safe defaults (a missing field never breaks the screen). */
export function statsFromJson(j: Record<string, unknown>): SitterStats {
  const n = (k: string) => (typeof j[k] === 'number' ? (j[k] as number) : Number(j[k] ?? 0) || 0);
  const r = (j.ratings ?? {}) as Record<string, number | null>;
  return {
    days: ([7, 30, 90].includes(n('days')) ? n('days') : 30) as StatsPeriod,
    pro: j.pro === true,
    areaRequests: typeof j.areaRequests === 'number' ? j.areaRequests : null,
    impressions: n('impressions'),
    impressionsBefore: n('impressionsBefore'),
    profileViews: n('profileViews'),
    profileViewsBefore: n('profileViewsBefore'),
    requests: n('requests'),
    requestsBefore: n('requestsBefore'),
    answered: n('answered'),
    medianAnswerMinutes: j.medianAnswerMinutes === null || j.medianAnswerMinutes === undefined ? null : Number(j.medianAnswerMinutes),
    agreed: n('agreed'),
    completed: n('completed'),
    cancelledByMe: n('cancelledByMe'),
    earnings: Array.isArray(j.earnings) ? (j.earnings as SitterStats['earnings']) : [],
    prices: Array.isArray(j.prices) ? (j.prices as SitterStats['prices']) : [],
    ratings: { count: Number(r.count ?? 0), care: r.care ?? null, communication: r.communication ?? null, punctuality: r.punctuality ?? null, overall: r.overall ?? null },
    clients: n('clients'),
    returningClients: n('returningClients'),
  };
}

/**
 * Demo and E2E (no Supabase project): believable numbers, the same for the same period, so the screen can be shown
 * and tested. Never used with a real account.
 */
export function demoSitterStats(days: StatsPeriod, currency = 'EUR', now = new Date(), pro = true): SitterStats {
  const k = days / 30;
  const month = (back: number) => {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - back, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  };
  return {
    days,
    pro,
    areaRequests: pro ? 14 : null,
    impressions: Math.round(214 * k),
    impressionsBefore: Math.round(180 * k),
    profileViews: Math.round(38 * k),
    profileViewsBefore: Math.round(41 * k),
    requests: Math.round(9 * k) || 1,
    requestsBefore: Math.round(7 * k) || 1,
    answered: Math.round(8 * k) || 1,
    medianAnswerMinutes: 95,
    agreed: Math.round(4 * k) || 1,
    completed: Math.round(3 * k),
    cancelledByMe: 0,
    earnings: [5, 4, 3, 2, 1, 0].map((b, i) => ({ month: month(b), currency, cents: [9800, 14200, 12100, 18600, 16400, 21300][i] })),
    prices: [{ service: 'boarding', currency, mineCents: 3150, areaCents: 2600 }],
    ratings: { count: 12, care: 4.9, communication: 4.4, punctuality: 4.8, overall: 4.8 },
    clients: 9,
    returningClients: 3,
  };
}

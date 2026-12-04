/**
 * Admin dashboard (founder's request of 04/12/2026): the server's numbers (public.admin_dashboard) and what the
 * screen derives from them. Pure and tested.
 */
export type ServiceKey = 'boarding' | 'homeVisits' | 'dogWalking';
export type MissionCounts = {
  requests: number;
  accepted: number;
  awaiting_payment: number;
  validated: number;
  in_progress: number;
  completed: number;
  cancelled_owner: number;
  cancelled_sitter: number;
};
export type MoneyCounts = { paid: number; refunded: number; owner_fees: number; commissions: number; to_sitters: number; held: number };
export type FunnelStep = { step: string; n: number };

export type AdminDashboard = {
  generated_at: string;
  days: number | null;
  country: string | null;
  users: { owners: number; sitters: number; new_owners: number; new_sitters: number; deleted: number };
  pets: { dogs: number; cats: number };
  activity: { online: number; today: number; week: number; month: number };
  missions: Record<ServiceKey, MissionCounts>;
  money: Record<'EUR' | 'CHF', MoneyCounts>;
  subscriptions: {
    club_active: number;
    club_new: number;
    club_ending: number;
    pro_active: number;
    pro_monthly: number;
    pro_yearly: number;
    pro_ending: number;
  };
  quality: { rating: number | null; reviews: number; first_night_sent: number; boarding_started: number; sitters_payout_ready: number };
  owner_funnel: FunnelStep[];
  sitter_funnel: FunnelStep[];
  lost_requests: { total: number; open: number; expired: number; cancelled: number; all_declined: number; never_paid: number };
};

export const FUNNEL_LABELS: Record<string, string> = {
  signed_up: 'Compte créé',
  pet_added: 'Animal ajouté',
  searched: 'Recherche faite',
  profile_opened: 'Profil de Pet Sitter ouvert',
  request_sent: 'Demande envoyée',
  sitter_answered: 'Réponse d’un Pet Sitter',
  price_agreed: 'Prix accepté',
  paid: 'Payée (mission verrouillée)',
  published: 'Profil publié',
  payout_ready: 'Paiements Stripe prêts',
  first_request: 'Première demande reçue',
  first_mission: 'Première mission',
};

export type FunnelRow = {
  step: string;
  label: string;
  n: number;
  /** Share of the previous step that got here (0–100), undefined for the first step. */
  fromPrevious?: number;
  /** Share of the first step (0–100). */
  fromStart: number;
  /** The step where most people stop (the largest absolute loss from the previous one). */
  biggestDrop: boolean;
};

const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0);

export function funnelRows(steps: FunnelStep[]): FunnelRow[] {
  const first = steps[0]?.n ?? 0;
  let worst = -1;
  let worstLoss = 0;
  steps.forEach((s, i) => {
    if (i === 0) return;
    const loss = steps[i - 1].n - s.n;
    if (loss > worstLoss) {
      worstLoss = loss;
      worst = i;
    }
  });
  return steps.map((s, i) => ({
    step: s.step,
    label: FUNNEL_LABELS[s.step] ?? s.step,
    n: s.n,
    fromPrevious: i === 0 ? undefined : pct(s.n, steps[i - 1].n),
    fromStart: i === 0 ? (first > 0 ? 100 : 0) : pct(s.n, first),
    biggestDrop: i === worst,
  }));
}

/** Missions of every service added up. */
export function missionTotals(m: AdminDashboard['missions']): MissionCounts {
  const zero: MissionCounts = { requests: 0, accepted: 0, awaiting_payment: 0, validated: 0, in_progress: 0, completed: 0, cancelled_owner: 0, cancelled_sitter: 0 };
  return (Object.values(m) as MissionCounts[]).reduce(
    (a, c) => Object.fromEntries(Object.keys(zero).map((k) => [k, a[k as keyof MissionCounts] + (c[k as keyof MissionCounts] ?? 0)])) as MissionCounts,
    zero,
  );
}

/** What 4PetsGo keeps: service fees + commissions. */
export const platformRevenue = (m: MoneyCounts) => m.owner_fees + m.commissions;

/** Requests of the period that did not become a mission (still open ones aside). */
export const lostShare = (l: AdminDashboard['lost_requests']) => pct(l.expired + l.cancelled + l.all_declined + l.never_paid, l.total);

export const PERIODS: { days: number | null; label: string }[] = [
  { days: 1, label: 'Aujourd’hui' },
  { days: 7, label: '7 jours' },
  { days: 30, label: '30 jours' },
  { days: 90, label: '90 jours' },
  { days: null, label: 'Tout' },
];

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

// ---------------------------------------------------------------------------------------------------------------
// Series, insights and the accounting workbook (founder's request of 04/12/2026).

export type MonthMoney = { paid: number; owner_fees: number; commissions: number; to_sitters: number; refunded: number };
export type MonthPoint = {
  month: string;
  new_owners: number;
  new_sitters: number;
  requests: number;
  paid_missions: number;
  completed: number;
  cancelled: number;
  money: Record<'EUR' | 'CHF', MonthMoney>;
};
export type DayPoint = { day: string; new_members: number; requests: number; paid_missions: number; active: number };
export type AdminSeries = { months: MonthPoint[]; days: DayPoint[] };

export type ServiceAverages = { missions: number; avg_price: number | null; avg_days: number | null; avg_platform: number | null };
export type AdminInsights = {
  averages: Record<ServiceKey, ServiceAverages>;
  conversion: { requests: number; answered: number; paid: number; median_answer_minutes: number | null };
  loyalty: { owners_with_mission: number; returning_owners: number; sitters_with_mission: number; club_missions: number };
  cancellations: { paid: number; cancelled: number; by_owner: number; by_sitter: number; closed_accounts: number };
  countries: { country: string; members: number; owners: number; sitters: number; paid_missions: number }[];
  payments_health: { jobs_pending: number; jobs_failed: number; checkout_open: number; sitters_without_payout: number };
  subscriptions_mrr_cents: { club: number; pro_monthly: number; pro_yearly: number };
};

export type MissionLine = {
  request_id: string;
  created: string;
  paid_at: string | null;
  start: string;
  end: string;
  ended_at: string | null;
  service: ServiceKey;
  country: string;
  currency: 'EUR' | 'CHF';
  status: string;
  price: number;
  owner_fee: number;
  owner_fee_refund: number;
  commission_rate: number;
  commission: number;
  sitter_earned: number;
  refund: number;
  paid: number;
  owner_club: boolean;
  cancelled_by: string | null;
};

export const percent = (part: number, whole: number) => pct(part, whole);

/** Monthly recurring revenue of the subscriptions, in cents (estimated from list prices). */
export const mrrCents = (m: AdminInsights['subscriptions_mrr_cents']) => m.club + m.pro_monthly + m.pro_yearly;

/** "2026-12" → "déc. 2026" (short French month, converted at display like every date). */
const MONTHS_FR = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
export function monthLabel(ym: string, withYear = true): string {
  const [y, m] = ym.split('-').map(Number);
  return withYear ? `${MONTHS_FR[m - 1]} ${y}` : MONTHS_FR[m - 1];
}

/** One bar per month for a chart: values and the tallest one. */
export function chartBars(points: MonthPoint[], value: (p: MonthPoint) => number): { label: string; value: number; ratio: number }[] {
  const values = points.map(value);
  const top = Math.max(1, ...values);
  return points.map((p, i) => ({ label: monthLabel(p.month, false), value: values[i], ratio: values[i] / top }));
}

/** Short amounts for the bars: "180 €", "1,1 k€", "CHF 90", "CHF 2.4k". */
export function compactAmount(cents: number, currency: 'EUR' | 'CHF'): string {
  const units = cents / 100;
  if (Math.abs(units) >= 1000) {
    const k = (Math.round(units / 100) / 10).toString();
    return currency === 'EUR' ? `${k.replace('.', ',')} k€` : `CHF ${k}k`;
  }
  const n = Math.round(units).toString();
  return currency === 'EUR' ? `${n} €` : `CHF ${n}`;
}

export const SERVICE_LABELS: Record<ServiceKey, string> = { boarding: 'Garde', homeVisits: 'Visite', dogWalking: 'Promenade' };
export const STATUS_LABELS: Record<string, string> = {
  pending_payment: 'En attente de paiement',
  confirmed: 'Payée',
  in_progress: 'En cours',
  completed: 'Terminée',
  cancelled: 'Annulée',
};

/**
 * The accounting workbook: a summary, month by month and currency by currency, one line per mission, and the
 * countries. Amounts in euros or francs (2 decimals), never a member's name. `t` translates the headers.
 */
export function accountingSheets(
  a: { dashboard: AdminDashboard; insights: AdminInsights; series: AdminSeries; missions: MissionLine[]; from: string; to: string },
  t: (fr: string) => string = (s) => s,
): { name: string; rows: (string | number | null | { amount: number })[][]; widths?: number[] }[] {
  const amt = (cents: number) => ({ amount: cents / 100 });
  const d = a.dashboard;
  const summary: (string | number | null | { amount: number })[][] = [
    [t('Indicateur'), t('Valeur')],
    [t('Période'), `${a.from} → ${a.to}`],
    [t('Owners'), d.users.owners],
    [t('Pet Sitters'), d.users.sitters],
    [t('Chiens'), d.pets.dogs],
    [t('Chats'), d.pets.cats],
    [t('Owner Club actifs'), d.subscriptions.club_active],
    [t('4PetsGo Pro actifs'), d.subscriptions.pro_active],
    [t('Abonnements, revenu mensuel estimé (€)'), amt(mrrCents(a.insights.subscriptions_mrr_cents))],
  ];
  for (const cur of ['EUR', 'CHF'] as const) {
    const m = d.money[cur];
    if (!m) continue;
    summary.push(
      [`${t('Payé par les Owners')} (${cur})`, amt(m.paid)],
      [`${t('Revenus 4PetsGo (frais + commissions)')} (${cur})`, amt(platformRevenue(m))],
      [`${t('Pour les Pet Sitters')} (${cur})`, amt(m.to_sitters)],
      [`${t('Remboursé')} (${cur})`, amt(m.refunded)],
    );
  }

  const monthly: (string | number | null | { amount: number })[][] = [
    [
      t('Mois'),
      t('Devise'),
      t('Missions payées'),
      t('Missions terminées'),
      t('Missions annulées'),
      t('Payé par les Owners'),
      t('Frais de service'),
      t('Commissions'),
      t('Revenus 4PetsGo'),
      t('Versé aux Pet Sitters'),
      t('Remboursé'),
      t('Nouveaux Owners'),
      t('Nouveaux Pet Sitters'),
      t('Demandes'),
    ],
  ];
  for (const p of a.series.months) {
    for (const cur of ['EUR', 'CHF'] as const) {
      const m = p.money?.[cur];
      // A currency with nothing that month is left out (most members pay in euros).
      if (!m || (cur === 'CHF' && !m.paid && !m.owner_fees && !m.commissions && !m.to_sitters && !m.refunded)) continue;
      monthly.push([
        p.month,
        cur,
        cur === 'EUR' ? p.paid_missions : null,
        cur === 'EUR' ? p.completed : null,
        cur === 'EUR' ? p.cancelled : null,
        amt(m.paid),
        amt(m.owner_fees),
        amt(m.commissions),
        amt(m.owner_fees + m.commissions),
        amt(m.to_sitters),
        amt(m.refunded),
        cur === 'EUR' ? p.new_owners : null,
        cur === 'EUR' ? p.new_sitters : null,
        cur === 'EUR' ? p.requests : null,
      ]);
    }
  }

  const missions: (string | number | null | { amount: number })[][] = [
    [
      t('Mission'),
      t('Créée le'),
      t('Payée le'),
      t('Début'),
      t('Fin'),
      t('Terminée le'),
      t('Service'),
      t('Pays'),
      t('Devise'),
      t('Statut'),
      t('Prix'),
      t('Frais de service'),
      t('Frais remboursés'),
      t('Taux de commission'),
      t('Commission'),
      t('Part du Pet Sitter'),
      t('Remboursé'),
      t('Payé'),
      t('Owner Club'),
      t('Annulée par'),
    ],
    ...a.missions.map((m) => [
      m.request_id,
      m.created,
      m.paid_at,
      m.start,
      m.end,
      m.ended_at,
      t(SERVICE_LABELS[m.service] ?? m.service),
      m.country,
      m.currency,
      t(STATUS_LABELS[m.status] ?? m.status),
      amt(m.price),
      amt(m.owner_fee),
      amt(m.owner_fee_refund),
      Number(m.commission_rate),
      amt(m.commission),
      amt(m.sitter_earned),
      amt(m.refund),
      amt(m.paid),
      m.owner_club ? t('Oui') : t('Non'),
      m.cancelled_by === 'owner' ? t('Owner') : m.cancelled_by === 'sitter' ? t('Pet Sitter') : null,
    ]),
  ];

  const countries: (string | number | null | { amount: number })[][] = [
    [t('Pays'), t('Membres'), t('Owners'), t('Pet Sitters'), t('Missions payées')],
    ...a.insights.countries.map((c) => [c.country, c.members, c.owners, c.sitters, c.paid_missions]),
  ];

  return [
    { name: t('Résumé'), rows: summary, widths: [46, 18] },
    { name: t('Par mois'), rows: monthly, widths: [10, 8, 10, 10, 10, 14, 14, 14, 14, 16, 12, 10, 10, 10] },
    { name: t('Missions'), rows: missions, widths: [14, 12, 12, 12, 12, 12, 12, 7, 7, 16, 12, 12, 12, 10, 12, 14, 12, 12, 10, 10] },
    { name: t('Par pays'), rows: countries, widths: [8, 10, 10, 12, 14] },
  ];
}

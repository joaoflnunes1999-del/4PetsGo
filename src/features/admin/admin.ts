import { CITIES } from '@/features/sitters/cities';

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
/** « 8,1 % » (French decimal comma, converted at display like every number). */
export const pctText = (n: number) => `${String(n).replace('.', ',')} %`;

/** "2026-12" → "déc. 2026" (short French month, converted at display like every date). */
const MONTHS_FR = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
export function monthLabel(ym: string, withYear = true): string {
  const [y, m] = ym.split('-').map(Number);
  return withYear ? `${MONTHS_FR[m - 1]} ${y}` : MONTHS_FR[m - 1];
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

// ---------------------------------------------------------------------------------------------------------------
// Admin reorganized (founder's approval of 19/12/2026): six tabs with sub-tabs, live numbers, growth, subscriptions,
// marketing and tips kept apart.

export type AdminTabKey = 'todo' | 'home' | 'growth' | 'activity' | 'finances' | 'marketing' | 'tools';
export type AdminTab = { key: AdminTabKey; label: string; icon: string; subs: { key: string; label: string }[] };
export const ADMIN_TABS: AdminTab[] = [
  // « À faire » first (founder's request of 31/12/2026): alerts, members' tickets, app errors, own tasks.
  {
    key: 'todo',
    label: 'À faire',
    icon: 'clipboard',
    subs: [
      { key: 'alerts', label: 'Alertes' },
      { key: 'reports', label: 'Signalements' },
      { key: 'bugs', label: 'Bugs' },
      { key: 'tasks', label: 'Mes tâches' },
    ],
  },
  { key: 'home', label: 'Accueil', icon: 'home', subs: [] },
  {
    key: 'growth',
    label: 'Croissance',
    icon: 'trending-up',
    subs: [
      { key: 'members', label: 'Membres' },
      { key: 'pets', label: 'Animaux' },
      { key: 'subscriptions', label: 'Abonnements' },
    ],
  },
  {
    key: 'activity',
    label: 'Activité',
    icon: 'calendar',
    subs: [
      { key: 'requests', label: 'Demandes' },
      { key: 'missions', label: 'Missions' },
      { key: 'quality', label: 'Qualité' },
    ],
  },
  {
    key: 'finances',
    label: 'Finances',
    icon: 'dollar-sign',
    subs: [
      { key: 'revenue', label: 'Revenus' },
      { key: 'tips', label: 'Pourboires' },
      { key: 'payments', label: 'Paiements' },
      { key: 'accounting', label: 'Comptabilité' },
    ],
  },
  {
    key: 'marketing',
    label: 'Marketing',
    icon: 'volume-2',
    subs: [
      { key: 'acquisition', label: 'Acquisition' },
      { key: 'loyalty', label: 'Fidélité' },
      { key: 'cities', label: 'Villes' },
    ],
  },
  {
    key: 'tools',
    label: 'Outils',
    icon: 'tool',
    subs: [
      { key: 'gifts', label: 'Cadeaux' },
      { key: 'documents', label: 'Justificatifs' },
      { key: 'individuals', label: 'Particuliers' },
      { key: 'account', label: 'Compte' },
    ],
  },
];

/** The sub-tab shown when a tab opens (its first one). */
export const firstSub = (tab: AdminTabKey) => ADMIN_TABS.find((t) => t.key === tab)?.subs[0]?.key ?? '';

export type GrowthUnit = 'day' | 'month' | 'year';
export const GROWTH_UNITS: { unit: GrowthUnit; label: string }[] = [
  { unit: 'day', label: 'Par jour' },
  { unit: 'month', label: 'Par mois' },
  { unit: 'year', label: 'Par année' },
];
export type GrowthPoint = {
  at: string;
  owners: number;
  sitters: number;
  deleted: number;
  pets_added: number;
  pets_removed: number;
  pro_monthly: number;
  pro_yearly: number;
  pro_gift: number;
  club_monthly: number;
  club_yearly: number;
  club_gift: number;
  pro_ended: number;
  club_ended: number;
};
export type AdminGrowth = {
  unit: GrowthUnit;
  points: GrowthPoint[];
  species_added: Record<string, number>;
  species_removed: Record<string, number>;
  totals: {
    owners: number;
    sitters: number;
    pets: number;
    species: Record<string, number>;
    club: number;
    club_monthly: number;
    club_yearly: number;
    club_ending: number;
    pro: number;
    pro_monthly: number;
    pro_yearly: number;
    pro_ending: number;
    mrr_cents: number;
    ended_30d: number;
    started_30d: number;
    paid_live: number;
  };
};
export type AdminEvent = { id: number; kind: string; detail: string | null; country: string | null; at: string; handle: string | null; city: string | null };
export type AdminMarketing = {
  providers: Record<string, number>;
  languages: Record<string, number>;
  activation: { owners: number; pet_7d: number; request_30d: number; sitters: number; sitter_published: number };
  basket: Partial<Record<'EUR' | 'CHF', { missions: number; avg_cents: number }>>;
  stickiness: { dau: number | null; mau: number };
  club_share: { owners: number; club: number };
  pro_share: { sitters: number; pro: number };
  cities: { city: string; country: string; members: number; owners: number; sitters: number; requests: number; paid_missions: number }[];
};
export type TipMoney = { tips: number; amount: number; fees: number; net: number; avg: number };
export type AdminTips = {
  tips: number;
  completed_missions: number;
  with_tip: number;
  reversed: number;
  waiting_transfer: number;
  presets: { '500': number; '1000': number; '1500': number; other: number };
  money: Partial<Record<'EUR' | 'CHF', TipMoney>>;
};
export type TipLine = {
  request_id: string;
  paid_at: string;
  transferred_at: string | null;
  country: string;
  currency: 'EUR' | 'CHF';
  status: 'paid' | 'transferred' | 'reversed';
  amount: number;
  fee: number;
  net: number;
};

/** "2026-12-19" → "19/12", "2026-12" → "déc.", "2026" → "2026". */
export function pointLabel(at: string, unit: GrowthUnit): string {
  if (unit === 'year') return at;
  if (unit === 'month') return monthLabel(at, false);
  const [, m, d] = at.split('-');
  return `${d}/${m}`;
}

export type StackBar = { label: string; a: number; b: number; ratioA: number; ratioB: number };
/** Bars of one or two stacked series (the tallest total fills the height). */
export function stackBars(labels: string[], a: number[], b: number[] = []): StackBar[] {
  const totals = labels.map((_, i) => (a[i] ?? 0) + (b[i] ?? 0));
  const top = Math.max(1, ...totals);
  return labels.map((label, i) => ({ label, a: a[i] ?? 0, b: b[i] ?? 0, ratioA: (a[i] ?? 0) / top, ratioB: (b[i] ?? 0) / top }));
}

export const sumOf = <T>(rows: T[], value: (r: T) => number) => rows.reduce((n, r) => n + value(r), 0);

/** New paid subscriptions of a point (gifts apart). */
export const clubStarted = (p: GrowthPoint) => p.club_monthly + p.club_yearly;
export const proStarted = (p: GrowthPoint) => p.pro_monthly + p.pro_yearly;

/** Cancellations of the last 30 days against the paid subscriptions alive 30 days ago (0–100). */
export function churnRate(t: AdminGrowth['totals']): number {
  const atStart = t.paid_live + t.ended_30d - t.started_30d;
  return pct(t.ended_30d, atStart);
}

const PLAN_LABELS: Record<string, string> = { monthly: 'Mensuel', yearly: 'Annuel', gift: 'Offert' };
const SPECIES_LABELS: Record<string, string> = {
  dog: 'Chien',
  cat: 'Chat',
  rodent: 'Lapin ou rongeur',
  bird: 'Oiseau',
  fish: 'Poisson',
  reptile: 'Reptile',
};
export const SPECIES_ORDER = ['dog', 'cat', 'rodent', 'bird', 'fish', 'reptile'] as const;
export const speciesLabel = (s: string) => SPECIES_LABELS[s] ?? s;
export const planLabel = (p: string | null) => (p ? (PLAN_LABELS[p] ?? p) : '');

/** What happened, in French (translated at display): « Owner Club · Annuel », « Animal ajouté · Chat »… */
export function eventTitle(e: Pick<AdminEvent, 'kind' | 'detail'>): { title: string; detail: string; ended: boolean } {
  const d = e.detail;
  switch (e.kind) {
    case 'owner_joined':
      return { title: 'Nouvel Owner', detail: '', ended: false };
    case 'sitter_joined':
      return { title: 'Nouveau Pet Sitter', detail: '', ended: false };
    case 'account_deleted':
      return { title: 'Compte supprimé', detail: d === 'sitter' ? 'Pet Sitter' : 'Owner', ended: true };
    case 'pet_added':
      return { title: 'Animal ajouté', detail: speciesLabel(d ?? ''), ended: false };
    case 'pet_removed':
      return { title: 'Animal retiré', detail: speciesLabel(d ?? ''), ended: true };
    case 'request_sent':
      return { title: 'Nouvelle demande', detail: SERVICE_LABELS[d as ServiceKey] ?? '', ended: false };
    case 'mission_paid':
      return { title: 'Mission payée', detail: '', ended: false };
    case 'mission_completed':
      return { title: 'Mission terminée', detail: '', ended: false };
    case 'mission_cancelled':
      return { title: 'Mission annulée', detail: d === 'sitter' ? 'Pet Sitter' : d === 'owner' ? 'Owner' : '', ended: true };
    case 'club_started':
    case 'club_ended':
      return { title: 'Owner Club', detail: planLabel(d), ended: e.kind === 'club_ended' };
    case 'pro_started':
    case 'pro_ended':
      return { title: '4PetsGo Plus', detail: planLabel(d), ended: e.kind === 'pro_ended' };
    case 'tip_paid':
      return { title: 'Pourboire reçu', detail: d ?? '', ended: false };
    default:
      return { title: e.kind, detail: d ?? '', ended: false };
  }
}

/** A city's name from its id (the id itself for a city no longer listed). */
export const cityLabel = (id: string | null) => (id ? (CITIES.find((c) => c.id === id)?.name ?? id) : '');

export const SUBSCRIPTION_KINDS = ['club_started', 'club_ended', 'pro_started', 'pro_ended'];

/**
 * A burst of pulses gives one reload: each pulse pushes the reload back, at most `max` ms after the first one
 * (a steady stream still reloads). Returns the delay before reloading.
 */
export function reloadDelay(firstPulseAt: number, now: number, wait = 1500, max = 6000): number {
  return Math.max(0, Math.min(wait, firstPulseAt + max - now));
}

type TipSums = { tips: number; amount: number; fee: number; net: number };
const tipSum = (rows: TipLine[]): TipSums => ({
  tips: rows.length,
  amount: sumOf(rows, (r) => r.amount),
  fee: sumOf(rows, (r) => r.fee),
  net: sumOf(rows, (r) => r.net),
});
const counted = (rows: TipLine[]) => rows.filter((r) => r.status !== 'reversed');
/** Tips paid (disputes aside) by « YYYY-MM » and currency. */
export function tipsByMonth(rows: TipLine[]): Record<string, Partial<Record<'EUR' | 'CHF', TipSums>>> {
  const out: Record<string, Partial<Record<'EUR' | 'CHF', TipSums>>> = {};
  for (const m of new Set(counted(rows).map((r) => r.paid_at.slice(0, 7)))) {
    out[m] = tipsByCurrency(rows.filter((r) => r.paid_at.slice(0, 7) === m));
  }
  return out;
}
/** Tips paid (disputes aside) by country. */
export function tipsByCountry(rows: TipLine[]): Record<string, TipSums> {
  const out: Record<string, TipSums> = {};
  for (const c of new Set(counted(rows).map((r) => r.country))) out[c] = tipSum(counted(rows).filter((r) => r.country === c));
  return out;
}
/** Tips paid (disputes aside) by currency. */
export function tipsByCurrency(rows: TipLine[]): Partial<Record<'EUR' | 'CHF', TipSums>> {
  const out: Partial<Record<'EUR' | 'CHF', TipSums>> = {};
  for (const cur of ['EUR', 'CHF'] as const) {
    const list = counted(rows).filter((r) => r.currency === cur);
    if (list.length) out[cur] = tipSum(list);
  }
  return out;
}

export const TIP_STATUS_LABELS: Record<TipLine['status'], string> = { paid: 'Payé, à virer', transferred: 'Versé', reversed: 'Annulé (litige)' };

type Cell = string | number | null | { amount: number };

/**
 * The accounting workbook: a summary, month by month and currency by currency, one line per mission, the tips on
 * their own sheet (never added to the missions' money), members and pets, subscriptions and the countries. Amounts
 * in euros or francs (2 decimals), never a member's name. `t` translates the headers.
 */
export function accountingSheets(
  a: {
    dashboard: AdminDashboard;
    insights: AdminInsights;
    series: AdminSeries;
    growth: AdminGrowth;
    missions: MissionLine[];
    tips: TipLine[];
    from: string;
    to: string;
  },
  t: (fr: string) => string = (s) => s,
): { name: string; rows: Cell[][]; widths?: number[] }[] {
  const amt = (cents: number) => ({ amount: cents / 100 });
  const d = a.dashboard;
  const g = a.growth.totals;
  const summary: Cell[][] = [
    [t('Indicateur'), t('Valeur')],
    [t('Période'), `${a.from} → ${a.to}`],
    [t('Owners'), d.users.owners],
    [t('Pet Sitters'), d.users.sitters],
    [t('Animaux'), g.pets],
    [t('Owner Club actifs'), g.club],
    [t('4PetsGo Plus actifs'), g.pro],
    [t('Abonnements, revenu mensuel estimé (€)'), amt(g.mrr_cents)],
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
  const tipCur = tipsByCurrency(a.tips);
  summary.push([], [t('Pourboires (à part des missions)'), null]);
  for (const cur of ['EUR', 'CHF'] as const) {
    const s = tipCur[cur];
    if (!s) continue;
    summary.push(
      [`${t('Pourboires')} (${cur})`, s.tips],
      [`${t('Pourboires payés par les Owners')} (${cur})`, amt(s.amount)],
      [`${t('Frais de paiement des pourboires')} (${cur})`, amt(s.fee)],
      [`${t('Pourboires pour les Pet Sitters')} (${cur})`, amt(s.net)],
    );
  }
  if (!tipCur.EUR && !tipCur.CHF) summary.push([t('Pourboires'), 0]);

  const tipMonths = tipsByMonth(a.tips);
  const monthly: Cell[][] = [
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
      t('Pourboires'),
      t('Pourboires payés'),
      t('Frais des pourboires'),
      t('Pourboires nets'),
      t('Nouveaux Owners'),
      t('Nouveaux Pet Sitters'),
      t('Demandes'),
    ],
  ];
  for (const p of a.series.months) {
    for (const cur of ['EUR', 'CHF'] as const) {
      const m = p.money?.[cur];
      const tip = tipMonths[p.month]?.[cur];
      // A currency with nothing that month is left out (most members pay in euros).
      if (!m || (cur === 'CHF' && !m.paid && !m.owner_fees && !m.commissions && !m.to_sitters && !m.refunded && !tip)) continue;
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
        tip?.tips ?? 0,
        amt(tip?.amount ?? 0),
        amt(tip?.fee ?? 0),
        amt(tip?.net ?? 0),
        cur === 'EUR' ? p.new_owners : null,
        cur === 'EUR' ? p.new_sitters : null,
        cur === 'EUR' ? p.requests : null,
      ]);
    }
  }

  const missions: Cell[][] = [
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

  const tips: Cell[][] = [
    [t('Mission'), t('Payé le'), t('Versé le'), t('Pays'), t('Devise'), t('Statut'), t('Montant'), t('Frais de paiement'), t('Pour le Pet Sitter')],
    ...a.tips.map((r) => [r.request_id, r.paid_at, r.transferred_at, r.country, r.currency, t(TIP_STATUS_LABELS[r.status] ?? r.status), amt(r.amount), amt(r.fee), amt(r.net)]),
  ];

  const members: Cell[][] = [
    [t('Mois'), t('Nouveaux Owners'), t('Nouveaux Pet Sitters'), t('Comptes supprimés'), t('Animaux ajoutés'), t('Animaux retirés')],
    ...a.growth.points.map((p) => [p.at, p.owners, p.sitters, p.deleted, p.pets_added, p.pets_removed]),
  ];

  const subscriptions: Cell[][] = [
    [
      t('Mois'),
      t('Owner Club annuels'),
      t('Owner Club mensuels'),
      t('Owner Club offerts'),
      t('Résiliations Owner Club'),
      t('4PetsGo Plus annuels'),
      t('4PetsGo Plus mensuels'),
      t('4PetsGo Plus offerts'),
      t('Résiliations 4PetsGo Plus'),
    ],
    ...a.growth.points.map((p) => [p.at, p.club_yearly, p.club_monthly, p.club_gift, p.club_ended, p.pro_yearly, p.pro_monthly, p.pro_gift, p.pro_ended]),
  ];

  const tipCountries = tipsByCountry(a.tips);
  const countries: Cell[][] = [
    [t('Pays'), t('Membres'), t('Owners'), t('Pet Sitters'), t('Missions payées'), t('Pourboires'), t('Pourboires payés')],
    ...a.insights.countries.map((c) => [
      c.country,
      c.members,
      c.owners,
      c.sitters,
      c.paid_missions,
      tipCountries[c.country]?.tips ?? 0,
      amt(tipCountries[c.country]?.amount ?? 0),
    ]),
  ];

  return [
    { name: t('Résumé'), rows: summary, widths: [46, 18] },
    { name: t('Par mois'), rows: monthly, widths: [10, 8, 10, 10, 10, 14, 14, 14, 14, 16, 12, 10, 14, 14, 14, 10, 10, 10] },
    { name: t('Missions'), rows: missions, widths: [14, 12, 12, 12, 12, 12, 12, 7, 7, 16, 12, 12, 12, 10, 12, 14, 12, 12, 10, 10] },
    { name: t('Pourboires'), rows: tips, widths: [14, 12, 12, 7, 7, 16, 12, 14, 16] },
    { name: t('Membres et animaux'), rows: members, widths: [10, 14, 16, 14, 14, 14] },
    { name: t('Abonnements'), rows: subscriptions, widths: [10, 16, 16, 16, 18, 18, 18, 18, 20] },
    { name: t('Par pays'), rows: countries, widths: [8, 10, 10, 12, 14, 12, 14] },
  ];
}

import { View } from 'react-native';

import { TodoSection } from '@/components/admin/TodoSection';
import type { AdminTodo } from '@/features/admin/todo';
import { Button, Chip, SegmentedTabs, Text } from '@/components/ui';
import { DocumentsSection } from '@/components/admin/DocumentsSection';
import { GiftsSection } from '@/components/admin/GiftsSection';
import { IndividualsSection } from '@/components/admin/IndividualsSection';
import { Bars, EventRow, Funnel, Grid, MissionTable, Row, Section, Stat, Table } from '@/components/admin/AdminParts';
import {
  churnRate,
  cityLabel,
  clubStarted,
  compactAmount,
  GROWTH_UNITS,
  lostShare,
  monthLabel,
  percent,
  pctText,
  platformRevenue,
  pointLabel,
  proStarted,
  SERVICE_LABELS,
  SPECIES_ORDER,
  speciesLabel,
  sumOf,
  type AdminDashboard,
  type AdminEvent,
  type AdminGrowth,
  type AdminInsights,
  type AdminMarketing,
  type AdminSeries,
  type AdminTabKey,
  type AdminTips,
  type GrowthUnit,
  type ServiceKey,
} from '@/features/admin/admin';
import { formatMoney } from '@/features/pricing/pricing';
import type { IndividualWatch } from '@/lib/admin';
import { spacing, themedStyles } from '@/theme';

export type AdminData = {
  dashboard?: AdminDashboard;
  series?: AdminSeries;
  insights?: AdminInsights;
  growth?: AdminGrowth;
  recent?: AdminEvent[];
  subscriptions?: AdminEvent[];
  marketing?: AdminMarketing;
  tips?: AdminTips;
  individuals?: IndividualWatch;
  pendingDocuments?: number;
  todo?: AdminTodo;
};

type Props = {
  tab: AdminTabKey;
  sub: string;
  data: AdminData;
  cols: number;
  unit: GrowthUnit;
  onUnit: (u: GrowthUnit) => void;
  onExport: () => void;
  exporting: boolean;
  exportNote?: string;
  onSignOut: () => void;
  /** Reads « À faire » again after an action. */
  onTodoChanged: () => void;
  /** Opens a tab and sub-tab (« Offrir encore » → Outils › Cadeaux). */
  onOpen: (tab: AdminTabKey, sub: string) => void;
};

const CURRENCIES = ['EUR', 'CHF'] as const;
const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

/** What the chosen tab and sub-tab show. */
export function AdminTabContent(p: Props) {
  const d = p.data;
  switch (p.tab) {
    case 'todo':
      return <TodoSection sub={p.sub} todo={d.todo} onChanged={p.onTodoChanged} onOpenTool={(s) => p.onOpen('tools', s)} />;
    case 'home':
      return d.dashboard && d.insights ? <Home {...p} dashboard={d.dashboard} insights={d.insights} /> : null;
    case 'growth':
      return d.growth && d.dashboard ? <Growth {...p} growth={d.growth} dashboard={d.dashboard} /> : null;
    case 'activity':
      return d.dashboard && d.insights && d.series ? <Activity {...p} dashboard={d.dashboard} insights={d.insights} series={d.series} /> : null;
    case 'finances':
      return d.dashboard && d.insights && d.series ? <Finances {...p} dashboard={d.dashboard} insights={d.insights} series={d.series} /> : null;
    case 'marketing':
      return d.dashboard && d.insights && d.marketing ? <Marketing {...p} dashboard={d.dashboard} insights={d.insights} marketing={d.marketing} /> : null;
    case 'tools':
      return p.sub === 'gifts' ? (
        <GiftsSection />
      ) : p.sub === 'documents' ? (
        <DocumentsSection />
      ) : p.sub === 'individuals' ? (
        <IndividualsSection />
      ) : (
        <Section title="Compte" testID="admin-account">
          <Text variant="callout" color="textMuted">
            Compte administrateur, double authentification active. Seuls des totaux et le @ public des membres sont affichés.
          </Text>
          <Button label="Se déconnecter" variant="secondary" onPress={p.onSignOut} testID="admin-signout" />
        </Section>
      );
  }
}

function Home({ dashboard: d, insights: i, data, cols }: Props & { dashboard: AdminDashboard; insights: AdminInsights }) {
  const eur = d.money.EUR;
  const waiting = data.tips?.waiting_transfer ?? 0;
  return (
    <>
      <Section title="En direct" testID="admin-home-live">
        <Grid cols={cols}>
          <Stat label="En ligne maintenant" value={d.activity.online} testID="admin-online" />
          <Stat label="Actifs aujourd’hui" value={d.activity.today} />
          <Stat label="Nouveaux membres" value={signed(d.users.new_owners + d.users.new_sitters)} sub={`${d.users.new_owners} Owners · ${d.users.new_sitters} Pet Sitters`} testID="admin-new-members" />
          <Stat label="Revenus 4PetsGo" value={eur ? formatMoney(platformRevenue(eur), 'EUR') : '–'} />
        </Grid>
      </Section>
      <Section title="À surveiller" testID="admin-home-watch">
        <Grid cols={cols}>
          <Stat label="Virements en échec" value={i.payments_health.jobs_failed} tone={i.payments_health.jobs_failed ? 'danger' : undefined} testID="admin-jobs-failed" />
          <Stat label="Paiements commencés, non terminés" value={i.payments_health.checkout_open} />
          <Stat label="Pet Sitters sans compte de versement" value={i.payments_health.sitters_without_payout} />
          <Stat label="Pourboires à virer" value={waiting} />
          <Stat label="Justificatifs à valider" value={data.pendingDocuments ?? '–'} testID="admin-documents-count" />
          <Stat label="Particuliers au-delà des seuils" value={data.individuals?.rows.length ?? '–'} testID="admin-individuals-count" />
        </Grid>
      </Section>
      <Section title="Activité récente" testID="admin-recent">
        {data.recent?.length ? (
          data.recent.map((e) => <EventRow key={e.id} e={e} />)
        ) : (
          <Text variant="callout" color="textMuted">
            Rien de nouveau pour le moment.
          </Text>
        )}
        <Text variant="caption" color="textMuted">
          Les chiffres se mettent à jour tout seuls à chaque inscription, animal, abonnement, demande, paiement ou pourboire.
        </Text>
      </Section>
    </>
  );
}

function UnitChips({ unit, onUnit }: { unit: GrowthUnit; onUnit: (u: GrowthUnit) => void }) {
  return (
    <View style={styles.chips}>
      {GROWTH_UNITS.map((u) => (
        <Chip key={u.unit} label={u.label} selected={unit === u.unit} onPress={() => onUnit(u.unit)} testID={`admin-unit-${u.unit}`} />
      ))}
    </View>
  );
}

function Growth({ growth: g, dashboard: d, sub, cols, unit, onUnit, data }: Props & { growth: AdminGrowth; dashboard: AdminDashboard }) {
  const labels = g.points.map((x) => pointLabel(x.at, g.unit));
  const t = g.totals;
  if (sub === 'pets') {
    const added = sumOf(g.points, (x) => x.pets_added);
    const removed = sumOf(g.points, (x) => x.pets_removed);
    return (
      <>
        <Section testID="admin-pets">
          <Grid cols={cols}>
            <Stat label="Animaux" value={t.pets} testID="admin-pets-total" />
            <Stat label="Ajoutés" value={signed(added)} />
            <Stat label="Retirés" value={removed} tone={removed ? 'danger' : undefined} testID="admin-pets-removed" />
            <Stat label="Solde" value={signed(added - removed)} />
          </Grid>
          <UnitChips unit={unit} onUnit={onUnit} />
          <Bars title="Animaux ajoutés" labels={labels} a={g.points.map((x) => x.pets_added)} testID="admin-chart-pets" />
          <Bars title="Animaux retirés" labels={labels} a={g.points.map((x) => x.pets_removed)} />
        </Section>
        <Section title="Par espèce">
          <Table
            head={['', 'Aujourd’hui', 'Ajoutés', 'Retirés']}
            rows={SPECIES_ORDER.map((s) => ({
              key: s,
              cells: [speciesLabel(s), String(t.species[s] ?? 0), String(g.species_added[s] ?? 0), String(g.species_removed[s] ?? 0)],
            }))}
            testID="admin-species"
          />
          <Text variant="caption" color="textMuted">
            Ajoutés et retirés sur la période du graphique. Un compte supprimé retire aussi ses animaux.
          </Text>
        </Section>
      </>
    );
  }
  if (sub === 'subscriptions') {
    const club = sumOf(g.points, clubStarted);
    const pro = sumOf(g.points, proStarted);
    const gifts = sumOf(g.points, (x) => x.club_gift + x.pro_gift);
    return (
      <>
        <Section testID="admin-subscriptions">
          <Grid cols={cols}>
            <Stat label="Owner Club actifs" value={t.club} sub={`${t.club_yearly} annuels · ${t.club_monthly} mensuels`} testID="admin-club" />
            <Stat label="4PetsGo Plus actifs" value={t.pro} sub={`${t.pro_yearly} annuels · ${t.pro_monthly} mensuels`} testID="admin-pro" />
            <Stat label="des Owners au Club" value={pctText(percent(t.club, t.owners))} />
            <Stat label="des Pet Sitters Plus" value={pctText(percent(t.pro, t.sitters))} />
            <Stat label="Résiliations (30 jours)" value={t.ended_30d} />
            <Stat label="Taux de résiliation" value={pctText(churnRate(t))} testID="admin-churn" />
            <Stat label="Abonnements, revenu mensuel estimé" value={formatMoney(t.mrr_cents, 'EUR')} testID="admin-mrr" />
            <Stat label="Résiliés en fin de période" value={t.club_ending + t.pro_ending} />
          </Grid>
          <UnitChips unit={unit} onUnit={onUnit} />
          <Bars title="Nouveaux abonnements" labels={labels} a={g.points.map(clubStarted)} b={g.points.map(proStarted)} legend={['Club', 'Plus']} testID="admin-chart-subscriptions" />
          <Text variant="caption" color="textMuted">
            Sur le graphique : {club} Owner Club et {pro} 4PetsGo Plus payés, {gifts} offerts. Revenu estimé d’après les prix ; Stripe a les montants exacts.
          </Text>
        </Section>
        <Section title="Derniers abonnements" testID="admin-last-subscriptions">
          {data.subscriptions?.length ? (
            data.subscriptions.map((e) => <EventRow key={e.id} e={e} />)
          ) : (
            <Text variant="callout" color="textMuted">
              Aucun abonnement pour le moment.
            </Text>
          )}
        </Section>
      </>
    );
  }
  const joined = sumOf(g.points, (x) => x.owners + x.sitters);
  const deleted = sumOf(g.points, (x) => x.deleted);
  return (
    <Section testID="admin-members">
      <Grid cols={cols}>
        <Stat label="Owners" value={t.owners} sub={signed(d.users.new_owners)} testID="admin-owners" />
        <Stat label="Pet Sitters" value={t.sitters} sub={signed(d.users.new_sitters)} testID="admin-sitters" />
        <Stat label="Comptes supprimés" value={d.users.deleted} tone={d.users.deleted ? 'danger' : undefined} />
        <Stat label="Actifs sur 30 jours" value={d.activity.month} />
      </Grid>
      <Text variant="caption" color="textMuted">
        « +n » : nouveaux sur la période choisie en haut.
      </Text>
      <UnitChips unit={unit} onUnit={onUnit} />
      <Bars title="Nouveaux membres" labels={labels} a={g.points.map((x) => x.owners)} b={g.points.map((x) => x.sitters)} legend={['Owners', 'Pet Sitters']} testID="admin-chart-members" />
      <Bars title="Comptes supprimés" labels={labels} a={g.points.map((x) => x.deleted)} />
      <Text variant="caption" color="textMuted">
        Sur le graphique : {joined} inscriptions, {deleted} comptes supprimés.
      </Text>
    </Section>
  );
}

function Activity({ dashboard: d, insights: i, series, sub, cols }: Props & { dashboard: AdminDashboard; insights: AdminInsights; series: AdminSeries }) {
  const months = series.months;
  const labels = months.map((m) => monthLabel(m.month, false));
  if (sub === 'missions') {
    const services: ServiceKey[] = ['boarding', 'homeVisits', 'dogWalking'];
    return (
      <>
        <Section title="Missions">
          <MissionTable missions={d.missions} />
          <Bars title="Missions payées" labels={labels} a={months.map((m) => m.paid_missions)} testID="admin-chart-missions" />
        </Section>
        <Section title="Moyennes par service">
          <Table
            head={['', 'Missions', 'Prix moyen', 'Jours', 'Revenu 4PetsGo']}
            rows={services.map((k) => {
              const a = i.averages[k];
              return {
                key: k,
                cells: [
                  SERVICE_LABELS[k],
                  String(a?.missions ?? 0),
                  a?.avg_price == null ? '–' : formatMoney(a.avg_price, 'EUR'),
                  a?.avg_days == null ? '–' : String(a.avg_days),
                  a?.avg_platform == null ? '–' : formatMoney(a.avg_platform, 'EUR'),
                ],
              };
            })}
          />
        </Section>
        <Section title="Annulations">
          <Grid cols={cols}>
            <Stat label="Missions payées puis annulées" value={pctText(percent(i.cancellations.cancelled, i.cancellations.paid))} />
            <Stat label="Par l’Owner" value={i.cancellations.by_owner} />
            <Stat label="Par le Pet Sitter" value={i.cancellations.by_sitter} />
            <Stat label="Comptes fermés" value={i.cancellations.closed_accounts} />
          </Grid>
        </Section>
      </>
    );
  }
  if (sub === 'quality') {
    return (
      <Section title="Qualité">
        <Grid cols={cols}>
          <Stat label="Note moyenne des Pet Sitters" value={d.quality.rating == null ? '–' : `${d.quality.rating} / 5`} />
          <Stat label="Avis" value={d.quality.reviews} />
          <Stat label="First Night Updates" value={`${d.quality.first_night_sent} / ${d.quality.boarding_started}`} />
          <Stat label="Pet Sitters payables (Stripe)" value={d.quality.sitters_payout_ready} />
        </Grid>
      </Section>
    );
  }
  return (
    <>
      <Section title="Demandes" testID="admin-requests">
        <Grid cols={cols}>
          <Stat label="Demandes" value={d.lost_requests.total} />
          <Stat label="Demandes avec une offre" value={pctText(percent(i.conversion.answered, i.conversion.requests))} />
          <Stat label="1re réponse (médiane)" value={i.conversion.median_answer_minutes == null ? '–' : `${i.conversion.median_answer_minutes} min`} />
          <Stat label="Demandes devenues missions payées" value={pctText(percent(i.conversion.paid, i.conversion.requests))} testID="admin-conversion" />
        </Grid>
        <Bars title="Demandes" labels={labels} a={months.map((m) => m.requests)} />
      </Section>
      <Section title="Demandes perdues">
        <Grid cols={cols}>
          <Stat label="Expirées sans accord" value={d.lost_requests.expired} />
          <Stat label="Annulées par l’Owner" value={d.lost_requests.cancelled} />
          <Stat label="Refusées partout" value={d.lost_requests.all_declined} />
          <Stat label="Prix accepté, jamais payée" value={d.lost_requests.never_paid} />
          <Stat label="Encore ouvertes" value={d.lost_requests.open} />
          <Stat label="Part perdue" value={pctText(lostShare(d.lost_requests))} />
        </Grid>
      </Section>
    </>
  );
}

function Finances(p: Props & { dashboard: AdminDashboard; insights: AdminInsights; series: AdminSeries }) {
  const { dashboard: d, insights: i, series, sub, cols, data } = p;
  const months = series.months;
  const labels = months.map((m) => monthLabel(m.month, false));
  if (sub === 'tips') {
    const tips = data.tips;
    if (!tips) return null;
    return (
      <>
        <Section testID="admin-tips">
          <Grid cols={cols}>
            <Stat label="Pourboires" value={tips.tips} testID="admin-tips-count" />
            <Stat label="Missions terminées avec un pourboire" value={pctText(percent(tips.with_tip, tips.completed_missions))} sub={`${tips.with_tip} / ${tips.completed_missions}`} />
            <Stat label="À virer aux Pet Sitters" value={tips.waiting_transfer} />
            <Stat label="Annulés (litige)" value={tips.reversed} tone={tips.reversed ? 'danger' : undefined} />
          </Grid>
          {CURRENCIES.map((cur) => {
            const m = tips.money[cur];
            if (!m) return null;
            return (
              <Grid key={cur} cols={cols}>
                <Stat label={`Payé par les Owners · ${cur}`} value={formatMoney(m.amount, cur)} />
                <Stat label="Frais de paiement (5 % + 0,25)" value={formatMoney(m.fees, cur)} />
                <Stat label="Pour les Pet Sitters" value={formatMoney(m.net, cur)} />
                <Stat label="Pourboire moyen" value={formatMoney(m.avg, cur)} />
              </Grid>
            );
          })}
          <Text variant="caption" color="textMuted">
            Les pourboires sont un paiement à part : jamais comptés dans les revenus ni les commissions des missions.
          </Text>
        </Section>
        <Section title="Montants choisis">
          <Row label="5" rawLabel value={String(tips.presets['500'])} />
          <Row label="10" rawLabel value={String(tips.presets['1000'])} />
          <Row label="15" rawLabel value={String(tips.presets['1500'])} />
          <Row label="Autre montant" value={String(tips.presets.other)} />
        </Section>
      </>
    );
  }
  if (sub === 'payments') {
    return (
      <Section title="Santé des paiements" testID="admin-payments">
        <Grid cols={cols}>
          <Stat label="Virements en attente" value={i.payments_health.jobs_pending} />
          <Stat label="Virements en échec" value={i.payments_health.jobs_failed} tone={i.payments_health.jobs_failed ? 'danger' : undefined} />
          <Stat label="Paiements commencés, non terminés" value={i.payments_health.checkout_open} />
          <Stat label="Pet Sitters sans compte de versement" value={i.payments_health.sitters_without_payout} />
        </Grid>
        {CURRENCIES.map((cur) => {
          const m = d.money[cur];
          if (!m || (!m.paid && !m.held)) return null;
          return (
            <View key={cur}>
              <Row label={`Retenu chez 4PetsGo · ${cur}`} rawLabel={false} value={formatMoney(m.held, cur)} strong />
              <Row label="Remboursé" value={formatMoney(m.refunded, cur)} />
            </View>
          );
        })}
      </Section>
    );
  }
  if (sub === 'accounting') {
    return (
      <Section title="Comptabilité">
        <Text variant="callout" color="textMuted">
          Un classeur Excel des 12 derniers mois : résumé, chaque mois par devise, une ligne par mission, les pourboires sur leur propre feuille, les
          membres et animaux, les abonnements et les pays. Sans nom ni adresse de membre.
        </Text>
        <Button label="Exporter vers Excel" icon="download" loading={p.exporting} onPress={p.onExport} testID="admin-export" />
        {p.exportNote ? (
          <Text variant="caption" color="danger">
            {p.exportNote}
          </Text>
        ) : null}
      </Section>
    );
  }
  const hasChf = months.some((m) => (m.money?.CHF?.paid ?? 0) > 0);
  return (
    <>
      {CURRENCIES.map((cur) => {
        const m = d.money[cur];
        if (!m || (cur === 'CHF' && !m.paid)) return null;
        return (
          <Section key={cur} title={cur} testID={`admin-revenue-${cur}`}>
            <Grid cols={cols}>
              <Stat label="Payé par les Owners" value={formatMoney(m.paid, cur)} />
              <Stat label="Revenus 4PetsGo" value={formatMoney(platformRevenue(m), cur)} testID={cur === 'EUR' ? 'admin-revenue' : undefined} />
              <Stat label="Frais de service" value={formatMoney(m.owner_fees, cur)} sub="10 % · 2 % Club" />
              <Stat label="Commissions" value={formatMoney(m.commissions, cur)} />
              <Stat label="Pour les Pet Sitters" value={formatMoney(m.to_sitters, cur)} sub={`${formatMoney(m.held, cur)} retenus`} />
              <Stat label="Part gardée par 4PetsGo" value={pctText(percent(platformRevenue(m), m.paid))} />
            </Grid>
          </Section>
        );
      })}
      <Section title="Évolution sur 12 mois">
        {data.growth ? (
          <Row label="Abonnements, revenu mensuel estimé" value={formatMoney(data.growth.totals.mrr_cents, 'EUR')} strong />
        ) : null}
        <Bars
          title="Revenus 4PetsGo (€)"
          labels={labels}
          a={months.map((m) => (m.money?.EUR?.owner_fees ?? 0) + (m.money?.EUR?.commissions ?? 0))}
          format={(n) => compactAmount(n, 'EUR')}
          testID="admin-chart-revenue"
        />
        <Bars title="Payé par les Owners (€)" labels={labels} a={months.map((m) => m.money?.EUR?.paid ?? 0)} format={(n) => compactAmount(n, 'EUR')} />
        {hasChf ? <Bars title="Payé par les Owners (CHF)" labels={labels} a={months.map((m) => m.money?.CHF?.paid ?? 0)} format={(n) => compactAmount(n, 'CHF')} /> : null}
      </Section>
    </>
  );
}

const PROVIDERS: Record<string, string> = { email: 'E-mail', google: 'Google', apple: 'Apple' };
const LANGUAGES: Record<string, string> = { fr: 'Français', pt: 'Português', en: 'English', es: 'Español', de: 'Deutsch', it: 'Italiano', nl: 'Nederlands' };

function Marketing({ dashboard: d, insights: i, marketing: m, sub, cols }: Props & { dashboard: AdminDashboard; insights: AdminInsights; marketing: AdminMarketing }) {
  if (sub === 'loyalty') {
    return (
      <Section title="Fidélité" testID="admin-loyalty">
        <Grid cols={cols}>
          <Stat label="Owners qui reviennent" value={pctText(percent(i.loyalty.returning_owners, i.loyalty.owners_with_mission))} sub={`${i.loyalty.returning_owners} / ${i.loyalty.owners_with_mission}`} />
          <Stat label="Pet Sitters avec une mission" value={i.loyalty.sitters_with_mission} />
          <Stat label="Missions Owner Club" value={i.loyalty.club_missions} />
          <Stat label="Actifs chaque jour / chaque mois" value={pctText(percent(m.stickiness.dau ?? 0, m.stickiness.mau))} sub={`${String(m.stickiness.dau ?? 0).replace('.', ',')} / ${m.stickiness.mau}`} />
          <Stat label="des Owners au Club" value={pctText(percent(m.club_share.club, m.club_share.owners))} />
          <Stat label="des Pet Sitters Plus" value={pctText(percent(m.pro_share.pro, m.pro_share.sitters))} />
          {CURRENCIES.map((cur) =>
            m.basket[cur] ? <Stat key={cur} label={`Panier moyen · ${cur}`} value={formatMoney(m.basket[cur]!.avg_cents, cur)} sub={`${m.basket[cur]!.missions} missions`} /> : null,
          )}
        </Grid>
        <Text variant="caption" color="textMuted">
          Panier moyen : ce que l’Owner paie pour une mission, frais compris.
        </Text>
      </Section>
    );
  }
  if (sub === 'cities') {
    return (
      <>
        <Section title="Villes" testID="admin-cities">
          {m.cities.length ? (
            <Table
              head={['', 'Owners', 'Pet Sitters', 'Owners par Pet Sitter', 'Demandes', 'Missions']}
              rows={m.cities.map((c) => ({
                key: c.city,
                rawFirst: true,
                cells: [
                  `${cityLabel(c.city)} · ${c.country}`,
                  String(c.owners),
                  String(c.sitters),
                  c.sitters ? String(Math.round((c.owners / c.sitters) * 10) / 10).replace('.', ',') : '–',
                  String(c.requests),
                  String(c.paid_missions),
                ],
              }))}
            />
          ) : (
            <Text variant="callout" color="textMuted">
              Aucun membre pour le moment.
            </Text>
          )}
          <Text variant="caption" color="textMuted">
            Beaucoup d’Owners par Pet Sitter : recruter des Pet Sitters dans cette ville.
          </Text>
        </Section>
        <Section title="Par pays">
          <Table
            head={['', 'Owners', 'Pet Sitters', 'Missions']}
            rows={i.countries.map((c) => ({ key: c.country, rawFirst: true, cells: [c.country, String(c.owners), String(c.sitters), String(c.paid_missions)] }))}
          />
        </Section>
      </>
    );
  }
  const a = m.activation;
  return (
    <>
      <Section title="Où les Owners s’arrêtent" testID="admin-acquisition">
        <Text variant="caption" color="textMuted">
          Owners inscrits sur la période, étape par étape, jusqu’à la mission verrouillée.
        </Text>
        <Funnel steps={d.owner_funnel} testID="admin-owner-funnel" />
      </Section>
      <Section title="Parcours des Pet Sitters">
        <Funnel steps={d.sitter_funnel} testID="admin-sitter-funnel" />
      </Section>
      <Section title="Nouveaux membres">
        <Grid cols={cols}>
          <Stat label="Owners avec un animal en 7 jours" value={pctText(percent(a.pet_7d, a.owners))} sub={`${a.pet_7d} / ${a.owners}`} />
          <Stat label="Owners avec une demande en 30 jours" value={pctText(percent(a.request_30d, a.owners))} sub={`${a.request_30d} / ${a.owners}`} />
          <Stat label="Pet Sitters avec un profil publié" value={pctText(percent(a.sitter_published, a.sitters))} sub={`${a.sitter_published} / ${a.sitters}`} />
        </Grid>
        <Text variant="label" color="textMuted">
          Inscription
        </Text>
        {Object.entries(m.providers).map(([k, n]) => (
          <Row key={k} label={PROVIDERS[k] ?? k} rawLabel value={String(n)} />
        ))}
        <Text variant="label" color="textMuted">
          Langue
        </Text>
        {Object.entries(m.languages)
          .sort((x, y) => y[1] - x[1])
          .map(([k, n]) => (
            <Row key={k} label={LANGUAGES[k] ?? k} rawLabel value={String(n)} />
          ))}
      </Section>
    </>
  );
}

/** Sub-tabs of the chosen tab (none on Accueil); a count after the label when given (« Alertes 3 »). */
export function AdminSubTabs({ tab, value, onChange, subs, counts }: { tab: AdminTabKey; value: string; onChange: (k: string) => void; subs: { key: string; label: string }[]; counts?: Record<string, number> }) {
  if (!subs.length) return null;
  return (
    <SegmentedTabs
      key={tab}
      options={subs.map((s) => ({ value: s.key, label: counts?.[s.key] ? `${s.label} ${counts[s.key]}` : s.label }))}
      value={value}
      onChange={onChange}
      scrollable
    />
  );
}

const styles = themedStyles(() => ({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
}));

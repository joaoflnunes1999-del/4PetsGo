import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ClubBadge } from '@/components/club/ClubBadge';
import { ClubLocked } from '@/components/club/ClubLocked';
import { Card, EmptyState, Icon, Screen, Text } from '@/components/ui';
import { agreedOffer } from '@/features/booking/negotiation';
import { clubSavingCents, isClubActive, missionSavingCents } from '@/features/club/club';
import { currencyFor, formatMoney } from '@/features/pricing/pricing';
import { getCity } from '@/features/sitters/cities';
import { formatRange } from '@/lib/dates';
import { fetchOwnerMissionFees, type OwnerMissionFee } from '@/lib/remote';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useAppStore } from '@/store/useAppStore';
import { colors, radius, spacing } from '@/theme';

const PERKS = [
  'Frais de service à 1 % au lieu de 5 % sur chaque mission',
  'Frais remboursés si vous annulez',
  'Le total de vos économies, mission par mission',  'L’agenda de tous les Pet Sitters pour planifier vos vacances',
];

/**
 * « Mes économies » (Owner Club, founder's decision of 03/12/2026): what the Club saved on each mission paid as a
 * member (fee at 1 % instead of 5 %, or the whole fee given back on a cancellation), and the total.
 */
export function SavingsScreen({ asTab }: { asTab?: boolean }) {
  const frame = asTab ? { hero: { title: 'Mes économies', right: <ClubBadge /> } } : { back: true, title: 'Mes économies', headerRight: <ClubBadge /> };
  const owner = useAppStore((s) => s.owner);
  const requests = useAppStore((s) => s.requests);
  const pets = useAppStore((s) => s.pets);
  const uid = useAppStore((s) => s.sync?.uid);
  const live = isSupabaseConfigured && !!uid;
  const [server, setServer] = useState<OwnerMissionFee[]>();
  useEffect(() => {
    if (!live || !uid) return;
    let alive = true;
    fetchOwnerMissionFees(uid)
      .then((rows) => alive && setServer(rows))
      .catch(() => alive && setServer([]));
    return () => {
      alive = false;
    };
  }, [live, uid]);

  if (!owner) {
    return (
      <Screen {...frame}>
        <EmptyState icon="award" title="Mes économies" body="Réservé aux propriétaires d’animaux." />
      </Screen>
    );
  }
  const member = isClubActive(owner);
  const currency = currencyFor(getCity(owner.cityId).country);
  // Missions of this account: the server's (live) or the locked requests of this device (demo).
  const missions: OwnerMissionFee[] =
    server ??
    requests
      .filter((r) => r.status === 'locked')
      .map((r) => ({ requestId: r.id, priceCents: agreedOffer(r)?.priceCents ?? 0, ownerFeeCents: null, ownerClub: member, status: 'confirmed', confirmedAt: r.lockedAt ?? null }))
      .filter((m) => m.priceCents > 0);
  const label = (id: string) => {
    const r = requests.find((x) => x.id === id);
    return r ? { title: pets.filter((p) => r.petIds.includes(p.id)).map((p) => p.name).join(', ') || r.id, dates: formatRange(r.startDate, r.service === 'dogWalking' ? 1 : r.days) } : { title: id, dates: '' };
  };

  if (!member) {
    const could = missions.filter((m) => m.status !== 'cancelled').reduce((sum, m) => sum + clubSavingCents(m.priceCents), 0);
    return (
      <Screen {...frame}>
        <ClubLocked
          title="Mes économies avec l’Owner Club"
          perks={PERKS}
          note={could > 0 ? `Avec l’Owner Club, vous auriez économisé ${formatMoney(could, currency)} sur vos missions.` : undefined}
          preview={<SavingsPreview currency={currency} />}
          testID="savings-locked"
        />
      </Screen>
    );
  }

  const paidAsMember = missions.filter((m) => m.ownerClub);
  const total = paidAsMember.reduce((sum, m) => sum + missionSavingCents(m.priceCents, m.status === 'cancelled'), 0);
  return (
    <Screen {...frame}>
      <Card style={styles.total} testID="savings-total">
        <Text variant="callout" color="textMuted">
          Économisé grâce à l’Owner Club
        </Text>
        <Text variant="displayM" raw>
          {formatMoney(total, currency)}
        </Text>
        <Text variant="caption" color="textMuted">
          {`${paidAsMember.length} mission${paidAsMember.length > 1 ? 's' : ''} payée${paidAsMember.length > 1 ? 's' : ''} avec le Club`}
        </Text>
      </Card>
      {paidAsMember.length === 0 ? (
        <EmptyState icon="percent" title="Pas encore d’économie" body="Vos frais de service à 1 % s’appliquent dès votre prochaine mission payée." />
      ) : (
        <View style={styles.list} testID="savings-list">
          {paidAsMember.map((m) => {
            const l = label(m.requestId);
            return (
              <Card key={m.requestId} onPress={() => router.push({ pathname: '/request/[id]', params: { id: m.requestId } })} style={styles.row}>
                <View style={styles.icon}>
                  <Icon name={m.status === 'cancelled' ? 'rotate-ccw' : 'percent'} size={18} color="accentStrong" />
                </View>
                <View style={styles.flex}>
                  <Text variant="bodyStrong" raw numberOfLines={1}>
                    {l.title}
                  </Text>
                  <Text variant="caption" color="textMuted">
                    {m.status === 'cancelled' ? `${l.dates} · annulée, frais remboursés` : `${l.dates} · ${formatMoney(m.priceCents, currency)}`}
                  </Text>
                </View>
                <Text variant="bodyStrong" color="success" raw>
                  {`−${formatMoney(missionSavingCents(m.priceCents, m.status === 'cancelled'), currency)}`}
                </Text>
              </Card>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

/** What the screen looks like for a member, shown greyed behind the Club card (example amounts, never real data). */
function SavingsPreview({ currency }: { currency: 'EUR' | 'CHF' }) {
  const rows = [
    { title: 'Garde de 7 jours', price: 25200 },
    { title: 'Visites, 5 jours', price: 9000 },
    { title: 'Garde de 3 jours', price: 10800 },
    { title: 'Garde de 7 jours', price: 23800 },
    { title: 'Visites, 5 jours', price: 8500 },
  ];
  return (
    <>
      <Card style={styles.total}>
        <Text variant="callout" color="textMuted">
          Économisé grâce à l’Owner Club
        </Text>
        <Text variant="displayM" raw>
          {formatMoney(rows.reduce((sum, r) => sum + clubSavingCents(r.price), 0), currency)}
        </Text>
      </Card>
      <View style={styles.list}>
        {rows.map((r) => (
          <Card key={r.title + r.price} style={styles.row}>
            <View style={styles.icon}>
              <Icon name="percent" size={18} color="accentStrong" />
            </View>
            <View style={styles.flex}>
              <Text variant="bodyStrong">{r.title}</Text>
              <Text variant="caption" color="textMuted" raw>
                {formatMoney(r.price, currency)}
              </Text>
            </View>
            <Text variant="bodyStrong" color="success" raw>
              {`−${formatMoney(clubSavingCents(r.price), currency)}`}
            </Text>
          </Card>
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  total: { gap: spacing.xxs, alignItems: 'flex-start' },
  list: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  icon: { width: 36, height: 36, borderRadius: radius.pill, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
});

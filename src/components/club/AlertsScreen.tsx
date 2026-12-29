import { router } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';

import { ClubBadge } from '@/components/club/ClubBadge';
import { ClubLocked } from '@/components/club/ClubLocked';
import { Card, EmptyState, Icon, Screen, Text } from '@/components/ui';
import { isClubActive } from '@/features/club/club';
import { timeAgo } from '@/features/likes/likes';
import { formatDay } from '@/lib/dates';
import { useAppStore } from '@/store/useAppStore';
import { colors, radius, spacing, themedStyles } from '@/theme';

const PERKS = [
  'Prévenu quand un Pet Sitter favori libère des jours',
  'Prévenu quand un Pet Sitter Plus s’installe près de chez vous',
  'Toutes vos alertes au même endroit',  'L’agenda de tous les Pet Sitters pour planifier vos vacances',
];

/**
 * « Mes alertes » (Owner Club, founder's decision of 03/12/2026): a favourite Pet Sitter frees days, a new Pro Pet
 * Sitter opens within 15 km of home. Computed on the device by `ClubWatcher`; opening the screen marks them read.
 */
export function AlertsScreen({ asTab }: { asTab?: boolean }) {
  const frame = asTab ? { hero: { title: 'Mes alertes', right: <ClubBadge /> } } : { back: true, title: 'Mes alertes', headerRight: <ClubBadge /> };
  const owner = useAppStore((s) => s.owner);
  const watch = useAppStore((s) => s.clubWatch);
  const favorites = useAppStore((s) => s.favoriteSitterIds);
  const member = isClubActive(owner);

  // Seen once the screen is open.
  const newest = watch?.alerts[0]?.at;
  useEffect(() => {
    const w = useAppStore.getState().clubWatch;
    if (member && w && newest && (!w.seenAt || w.seenAt < newest)) useAppStore.getState().setClubWatch({ ...w, seenAt: new Date().toISOString() });
  }, [member, newest]);

  if (!owner) {
    return (
      <Screen {...frame}>
        <EmptyState icon="bell" title="Mes alertes" body="Réservé aux propriétaires d’animaux." />
      </Screen>
    );
  }
  if (!member) {
    return (
      <Screen {...frame}>
        <ClubLocked title="Mes alertes avec l’Owner Club" perks={PERKS} preview={<AlertsPreview />} testID="alerts-locked" />
      </Screen>
    );
  }
  const alerts = watch?.alerts ?? [];
  return (
    <Screen {...frame}>
      <Text variant="caption" color="textMuted">
        {favorites.length
          ? `Vous suivez ${favorites.length} Pet Sitter${favorites.length > 1 ? 's' : ''} favori${favorites.length > 1 ? 's' : ''} et les nouveaux Pet Sitters Plus à moins de 15 km.`
          : 'Ajoutez des Pet Sitters à vos favoris (cœur) pour savoir quand ils libèrent des jours.'}
      </Text>
      {alerts.length === 0 ? (
        <EmptyState icon="bell" title="Aucune alerte pour l’instant" body="Vous serez prévenu ici dès qu’un favori libère des jours ou qu’un Pet Sitter Plus s’installe près de chez vous." />
      ) : (
        <View style={styles.list} testID="alerts-list">
          {alerts.map((a) => (
            <Card key={a.id} onPress={() => router.push({ pathname: '/sitter/[id]', params: { id: a.sitterId } })} style={styles.row} testID={`club-alert-${a.kind}`}>
              <View style={styles.icon}>
                <Icon name={a.kind === 'freed' ? 'calendar' : 'mci:map-marker-star-outline'} size={18} color="accentStrong" />
              </View>
              <View style={styles.flex}>
                <Text variant="bodyStrong">
                  {a.kind === 'freed' ? `@${a.sitterName} est de nouveau disponible` : `Nouveau Pet Sitter Plus près de chez vous : @${a.sitterName}`}
                </Text>
                <Text variant="caption" color="textMuted">
                  {a.kind === 'freed' && a.day ? `À partir du ${formatDay(a.day)} · ${timeAgo(a.at)}` : timeAgo(a.at)}
                </Text>
              </View>
              <Icon name="chevron-right" size={18} color="textSubtle" />
            </Card>
          ))}
        </View>
      )}
    </Screen>
  );
}

/** What the screen looks like for a member, shown greyed behind the Club card (example lines, never real data). */
function AlertsPreview() {
  const rows = [
    { icon: 'calendar' as const, title: 'Votre Pet Sitter favori est de nouveau disponible', sub: 'À partir du 15 févr. · il y a 2 h' },
    { icon: 'mci:map-marker-star-outline' as const, title: 'Nouveau Pet Sitter Plus près de chez vous', sub: 'à 3 km · hier' },
    { icon: 'calendar' as const, title: 'Votre Pet Sitter favori a libéré une semaine', sub: 'Du 1 au 7 mars · il y a 3 j' },
    { icon: 'mci:map-marker-star-outline' as const, title: 'Nouveau Pet Sitter Plus près de chez vous', sub: 'à 3 km · hier' },
    { icon: 'calendar' as const, title: 'Votre Pet Sitter favori est de nouveau disponible', sub: 'À partir du 15 févr. · il y a 2 h' },
    { icon: 'calendar' as const, title: 'Votre Pet Sitter favori a libéré une semaine', sub: 'Du 1 au 7 mars · il y a 3 j' },
  ];
  return (
    <View style={styles.list}>
      {rows.map((r, i) => (
        <Card key={i} style={styles.row}>
          <View style={styles.icon}>
            <Icon name={r.icon} size={18} color="accentStrong" />
          </View>
          <View style={styles.flex}>
            <Text variant="bodyStrong">{r.title}</Text>
            <Text variant="caption" color="textMuted">
              {r.sub}
            </Text>
          </View>
        </Card>
      ))}
    </View>
  );
}

const styles = themedStyles(() => ({
  list: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  icon: { width: 36, height: 36, borderRadius: radius.pill, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
}));

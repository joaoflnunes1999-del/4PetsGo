import { View, type GestureResponderEvent } from 'react-native';

import { LevelBadge } from '@/components/sitters/LevelBadge';
import { SitterBadges } from '@/components/sitters/SitterBadges';
import { Rating } from '@/components/sitters/Rating';
import { SitterAvatar } from '@/components/sitters/SitterAvatar';
import { AnimatedIcon, Button, Icon, Tappable, Text, ConcentricView } from '@/components/ui';
import type { Currency, ServiceType, SitterProfile } from '@/domain/types';
import { formatMoney } from '@/features/pricing/pricing';
import { PRICE_UNIT } from '@/features/sitters/averagePrice';
import { sitterPlaceName } from '@/features/sitters/cities';
import { formatDistance } from '@/features/sitters/geo';
import { colors, radius, shadow, spacing, themedStyles } from '@/theme';

type Props = {
  sitter: SitterProfile;
  distanceKm: number;
  service: ServiceType;
  /** Average of the sitter's latest stays for the same animal type (cents), if any. */
  averageCents?: number;
  currency: Currency;
  favorite: boolean;
  onToggleFavorite: () => void;
  onOpen: (e?: GestureResponderEvent) => void;
  /** Starts a request to this sitter alone (founder's request, 02/12/2026); absent when the member cannot send one. */
  onRequest?: () => void;
};

/** Bottom card shown when a pin is tapped (founder's mock-up of 30/11/2026). */
export function SitterMapCard({ sitter, distanceKm, service, averageCents, currency, favorite, onToggleFavorite, onOpen, onRequest }: Props) {
  return (
    <ConcentricView style={styles.card} testID="map-card">
      <View style={styles.row}>
        <SitterAvatar sitter={sitter} size={72} />
        <View style={styles.flex}>
          <Text variant="displayS">{sitter.firstName}</Text>
          <Rating sitter={sitter} />
          <View style={styles.place}>
            <Icon name="map-pin" size={14} color="textMuted" />
            <Text variant="caption" color="textMuted">
              {sitterPlaceName(sitter)} · {formatDistance(distanceKm)}
            </Text>
          </View>
          {/* Every sitter shows their level and Paw Points in search (founder's request, 01/12/2026). */}
          <View testID="map-card-level">
            <LevelBadge pawPoints={sitter.pawPoints} />
          </View>
          <SitterBadges sitter={sitter} />
        </View>
        <Tappable
          accessibilityRole="button"
          accessibilityLabel={favorite ? `Retirer ${sitter.firstName} des favoris` : `Ajouter ${sitter.firstName} aux favoris`}
          accessibilityState={{ selected: favorite }}
          onPress={onToggleFavorite}
          style={styles.heart}
          testID="map-card-favorite">
          <AnimatedIcon name={favorite ? 'mci:heart' : 'mci:heart-outline'} size={26} color={colors.favorite} />
        </Tappable>
      </View>
      {averageCents != null ? (
        <View testID="map-card-price">
          <Text variant="title">
            {formatMoney(averageCents, currency)} / {PRICE_UNIT[service]}
          </Text>
          <Text variant="caption" color="textMuted">
            Prix moyen
          </Text>
        </View>
      ) : (
        <Text variant="caption" color="textMuted" testID="map-card-price">
          Pas encore de garde pour ce type d’animal : prix à négocier dans la demande.
        </Text>
      )}
      {onRequest ? (
        <View style={styles.actions}>
          <Button label="Envoyer une demande" onPress={onRequest} testID="map-card-request" />
          <Button label="Voir le profil" variant="ghost" size="sm" onPress={onOpen} testID="map-card-open" />
        </View>
      ) : (
        <Button label="Voir le profil" variant="warm" onPress={onOpen} testID="map-card-open" />
      )}
    </ConcentricView>
  );
}

const styles = themedStyles(() => ({
  card: { backgroundColor: colors.surface, borderRadius: radius.xl, padding: spacing.lg, gap: spacing.md, ...shadow.floating },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  flex: { flex: 1, gap: spacing.xxs },
  place: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  actions: { gap: spacing.xxs },
  heart: { alignSelf: 'flex-start', padding: spacing.xxs },
}));

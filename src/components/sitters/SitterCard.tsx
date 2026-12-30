import { StyleSheet, View, type GestureResponderEvent } from 'react-native';

import { Badge, Card, Icon, Text, Tappable } from '@/components/ui';
import type { SitterProfile } from '@/domain/types';
import { sitterPlaceName } from '@/features/sitters/cities';
import { SERVICE_NAMES, sitterHighlights } from '@/features/sitters/facts';
import { formatDistance } from '@/features/sitters/geo';
import { colors, radius, spacing, themedStyles } from '@/theme';

import { LevelBadge } from './LevelBadge';
import { SitterBadges } from './SitterBadges';
import { Rating } from './Rating';
import { SitterAvatar } from './SitterAvatar';

type Props = {
  sitter: SitterProfile;
  distanceKm: number;
  boosted: boolean;
  /** « En avant »: one of the limited Pro places at the top of the list. */
  featured?: boolean;
  selected: boolean;
  onToggle: () => void;
  onPress: (e?: GestureResponderEvent) => void;
};

/** Result card: identity, then the living-situation highlights owners care about. No price (negotiated per request). */
export function SitterCard({ sitter, distanceKm, boosted, featured, selected, onToggle, onPress }: Props) {
  return (
    <Card onPress={onPress} style={[styles.card, selected ? styles.selected : null]} testID={`sitter-card-${sitter.id}`} accessibilityLabel={`Profil de ${sitter.firstName}`}>
      <View style={styles.row}>
        <SitterAvatar sitter={sitter} size={64} />
        <View style={styles.body}>
          <View style={styles.nameRow}>
            <Text variant="displayS">{sitter.firstName}</Text>
            {boosted ? <Badge label="Nouveau" tone="accent" icon="zap" /> : null}
          </View>
          <Text variant="caption" color="textMuted">
            {sitterPlaceName(sitter)} · {formatDistance(distanceKm)}
          </Text>
          <Rating sitter={sitter} />
          <SitterBadges sitter={sitter} featured={featured} />
        </View>
        <Tappable
          testID={`select-${sitter.id}`}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: selected }}
          accessibilityLabel={`Ajouter ${sitter.firstName} à ma demande`}
          hitSlop={10}
          onPress={onToggle}
          style={[styles.check, selected ? styles.checkOn : null]}>
          {selected ? <Icon name="check" size={18} color="textInverse" /> : null}
        </Tappable>
      </View>
      <View style={styles.tags}>
        {sitterHighlights(sitter).map((h) => (
          <View key={h} style={styles.tag}>
            <Text variant="caption" color="text">
              {h}
            </Text>
          </View>
        ))}
      </View>
      <View style={styles.divider} />
      <View style={styles.footer}>
        <LevelBadge pawPoints={sitter.pawPoints} />
        <View style={styles.services}>
          {sitter.services.map((s) => (
            <Icon key={s.type} name={SERVICE_NAMES[s.type].icon} size={16} color="primary" />
          ))}
        </View>
      </View>
    </Card>
  );
}

const styles = themedStyles(() => ({
  card: { gap: spacing.md, borderWidth: 1.5, borderColor: 'transparent' },
  selected: { borderColor: colors.brand },
  row: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  body: { flex: 1, gap: spacing.xxs },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  check: {
    width: 30,
    height: 30,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: colors.selected, borderColor: colors.selected },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  tag: { backgroundColor: colors.surfaceMuted, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  services: { flexDirection: 'row', gap: spacing.sm },
}));

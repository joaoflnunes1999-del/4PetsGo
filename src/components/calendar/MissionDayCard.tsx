import { StyleSheet, View } from 'react-native';

import { Icon, Text } from '@/components/ui';
import type { BookingRequest } from '@/domain/types';
import { agreedOffer, agreedPriceCents } from '@/features/booking/negotiation';
import { SERVICE_LABELS, formatMoney } from '@/features/pricing/pricing';
import { sitterNetCents } from '@/features/pricing/sitterShare';
import { formatRange } from '@/lib/dates';
import { colors, radius, shadow, spacing, themedStyles } from '@/theme';
import { speciesIcon } from '@/features/pets/species';

type Props = {
  request: BookingRequest;
  /** The Pet Sitter's commission rate: the amount shown is what they receive. */
  commissionRate: number;
  /** Hover card of the agenda (web): smaller, floating. */
  floating?: boolean;
};

/**
 * What a Pet Sitter needs to know about the mission of a day of their agenda (founder's request, 02/12/2026):
 * service, dates, pets, Owner, amount received and mission id. Shown on hover (web) and on a tap (sheet).
 */
export function MissionDayCard({ request, commissionRate, floating }: Props) {
  const agreed = agreedOffer(request);
  const days = request.service === 'dogWalking' ? 1 : request.days;
  const pets = (request.petSummaries ?? []).map((p) => p.name).join(', ');
  return (
    <View style={[styles.card, floating ? styles.floating : null]} testID={`mission-day-${request.id}`}>
      <View style={styles.row}>
        <Icon name="mci:paw" size={16} color="primary" />
        <Text variant="bodyStrong" style={styles.flex}>
          {SERVICE_LABELS[request.service]}
        </Text>
      </View>
      <View style={styles.row}>
        <Icon name="calendar" size={14} color="textMuted" />
        <Text variant="callout" color="textMuted" style={styles.flex}>
          {formatRange(request.startDate, days)}
        </Text>
      </View>
      {pets ? (
        <View style={styles.row}>
          <Icon name={speciesIcon(request.petSummaries?.[0]?.species)} size={14} color="textMuted" />
          <Text variant="callout" raw style={styles.flex}>
            {pets}
          </Text>
        </View>
      ) : null}
      {request.ownerName ? (
        <View style={styles.row}>
          <Icon name="user" size={14} color="textMuted" />
          <Text variant="callout" raw style={styles.flex}>
            {`@${request.ownerName}`}
          </Text>
        </View>
      ) : null}
      {agreed ? (
        <View style={styles.row}>
          <Icon name="credit-card" size={14} color="textMuted" />
          <Text variant="callout" style={styles.flex}>
            {`Vous recevrez ${formatMoney(sitterNetCents(agreedPriceCents(request) ?? agreed.priceCents, commissionRate), request.currency)}`}
          </Text>
        </View>
      ) : null}
      <Text variant="caption" color="textMuted" raw>
        {request.id}
      </Text>
    </View>
  );
}

const styles = themedStyles(() => ({
  card: { gap: spacing.xs },
  floating: { padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, ...shadow.floating },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
}));

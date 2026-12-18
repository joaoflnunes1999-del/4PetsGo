import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { Rating } from '@/components/sitters/Rating';
import { Button, ElasticRow, Icon, Sheet, Tappable, Text } from '@/components/ui';
import type { SitterProfile } from '@/domain/types';
import type { PublicReview } from '@/features/reviews/sitterReviews';
import { colors, layout, radius, spacing, themedStyles } from '@/theme';
import { useT } from '@/i18n';
import { blockTabSwipe } from '@/components/navigation/TabSwipe';

const monthYear = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });

function Stars({ rating }: { rating: number }) {
  const t = useT();
  return (
    <View style={styles.stars} accessibilityLabel={t('{0} sur 5').replace('{0}', String(rating))}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Icon key={i} name={i <= Math.round(rating) ? 'mci:star' : 'mci:star-outline'} size={14} color="accent" />
      ))}
    </View>
  );
}

function ReviewItem({ review, lines }: { review: PublicReview; lines?: number }) {
  return (
    <>
      <View style={styles.head}>
        <View style={styles.initial}>
          <Text variant="bodyStrong" color="primary">
            {review.author.charAt(0)}
          </Text>
        </View>
        <View style={styles.flex}>
          <Text variant="bodyStrong">{review.author}</Text>
          <Text variant="caption" color="textMuted">
            {monthYear(review.createdAt)}
          </Text>
        </View>
        <Stars rating={review.rating} />
      </View>
      {review.comment ? (
        <Text variant="callout" numberOfLines={lines} raw>
          {review.comment}
        </Text>
      ) : null}
    </>
  );
}

/** Reviews window on a sitter's profile: a swipeable strip of the latest reviews, and a sheet with all of them. */
export function ReviewsWindow({ sitter, reviews }: { sitter: SitterProfile; reviews: PublicReview[] }) {
  const [open, setOpen] = useState(false);
  const { width } = useWindowDimensions();
  const cardWidth = Math.min(width, layout.maxContentWidth) * 0.78;

  return (
    <View style={styles.wrap} testID="sitter-reviews">
      <View style={styles.titleRow}>
        <Text variant="title" style={styles.flex}>
          Avis
        </Text>
        <Rating sitter={sitter} />
      </View>
      {reviews.length === 0 ? (
        <View style={[styles.card, styles.empty]}>
          <Text variant="callout" color="textMuted">
            {sitter.firstName} n’a pas encore d’avis. Les avis apparaissent après chaque mission terminée.
          </Text>
        </View>
      ) : (
        <>
          <ElasticRow onTouchStart={blockTabSwipe} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip} snapToInterval={cardWidth + spacing.md} decelerationRate="fast">
            {reviews.slice(0, 5).map((r) => (
              <View key={r.id} style={[styles.card, { width: cardWidth }]} testID={`review-${r.id}`}>
                <ReviewItem review={r} lines={4} />
              </View>
            ))}
          </ElasticRow>
          <Tappable accessibilityRole="button" onPress={() => setOpen(true)} style={styles.all} testID="sitter-reviews-all">
            <Text variant="callout" color="primary">
              Voir tous les avis ({sitter.reviewCount || reviews.length})
            </Text>
            <Icon name="chevron-right" size={16} color="primary" />
          </Tappable>
        </>
      )}
      <Sheet visible={open} onClose={() => setOpen(false)} title={`Avis sur ${sitter.firstName}`}>
        <View style={styles.sheetHead}>
          <Rating sitter={sitter} />
          {sitter.reviewCount > reviews.length ? (
            <Text variant="caption" color="textMuted">
              Les {reviews.length} avis les plus récents
            </Text>
          ) : null}
        </View>
        {reviews.map((r, i) => (
          <View key={r.id} style={[styles.sheetItem, i > 0 ? styles.divider : null]}>
            <ReviewItem review={r} />
          </View>
        ))}
        <Button label="Fermer" variant="ghost" onPress={() => setOpen(false)} testID="sitter-reviews-close" />
      </Sheet>
    </View>
  );
}

const styles = themedStyles(() => ({
  wrap: { gap: spacing.sm },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  strip: { gap: spacing.md, paddingRight: spacing.lg },
  card: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  empty: { alignSelf: 'stretch' },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  initial: { width: 36, height: 36, borderRadius: radius.pill, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  stars: { flexDirection: 'row', gap: 1 },
  all: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxs, alignSelf: 'flex-start', paddingVertical: spacing.xs },
  sheetHead: { gap: spacing.xxs, marginBottom: spacing.sm },
  sheetItem: { gap: spacing.sm, paddingVertical: spacing.md },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
}));

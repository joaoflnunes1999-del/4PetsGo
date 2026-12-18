import { View } from 'react-native';

import { Button, Icon, Input, Text, Tappable, ConcentricView } from '@/components/ui';
import type { ChatParty, MissionChat } from '@/features/chat/types';
import { REVIEW_CRITERIA, REVIEW_PUBLISH_DAYS } from '@/features/reviews/criteria';
import { colors, radius, shadow, spacing, themedStyles } from '@/theme';
import { useDraft } from '@/store/drafts';
import { useT } from '@/i18n';

export function Stars({ value, size = 16 }: { value: number; size?: number }) {
  const t = useT();
  return (
    <View style={styles.stars} accessibilityLabel={t('{0} sur 5').replace('{0}', String(value))}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Icon key={i} name={i <= Math.round(value) ? 'mci:star' : 'mci:star-outline'} size={size} color="accent" />
      ))}
    </View>
  );
}

type CardProps = { chat: MissionChat; me: ChatParty; otherName: string; onReview: () => void };

/** Shown in the chat once the mission is completed. Reviews stay hidden until both are in (or 14 days). */
export function ReviewCard({ chat, me, otherName, onReview }: CardProps) {
  const mine = chat.reviews?.[me];
  const theirs = chat.reviews?.[me === 'owner' ? 'sitter' : 'owner'];
  return (
    <View style={styles.wrap}>
      <ConcentricView style={styles.card} testID={mine && theirs ? 'review-published' : mine ? 'review-waiting' : 'review-todo'}>
        <View style={styles.head}>
          <View style={styles.icon}>
            <Icon name="mci:star-outline" size={20} color="accentStrong" />
          </View>
          <Text variant="title" style={styles.flex}>
            {mine && theirs ? 'Avis publiés' : `Votre avis sur ${otherName}`}
          </Text>
        </View>
        {!mine ? (
          <>
            <Text variant="callout" color="textMuted">
              Comment s’est passée la mission ? Votre avis restera masqué jusqu’à ce que {otherName} donne le sien, ou pendant{' '}
              {REVIEW_PUBLISH_DAYS} jours.
            </Text>
            <Button label="Donner mon avis" icon="star" size="sm" onPress={onReview} testID="review-open" />
          </>
        ) : !theirs ? (
          <>
            <View style={styles.row}>
              <Text variant="callout">Votre note</Text>
              <Stars value={mine.rating} />
            </View>
            <Text variant="callout" color="textMuted">
              Votre avis est enregistré. Il sera visible quand {otherName} aura donné le sien, ou dans {REVIEW_PUBLISH_DAYS} jours.
            </Text>
          </>
        ) : (
          <>
            <View style={styles.row}>
              <Text variant="callout">Votre note pour {otherName}</Text>
              <Stars value={mine.rating} />
            </View>
            <View style={styles.row}>
              <Text variant="callout">Note de {otherName}</Text>
              <Stars value={theirs.rating} />
            </View>
            {theirs.comment ? (
              <Text variant="body" style={styles.comment}>
                « {theirs.comment} »
              </Text>
            ) : null}
          </>
        )}
      </ConcentricView>
    </View>
  );
}

/** Review form: 4 criteria with tappable stars + optional comment. */
export function ReviewForm({ role, otherName, onSubmit, draftKey = 'review:none' }: { role: ChatParty; otherName: string; onSubmit: (c: Record<string, number>, comment: string) => void; draftKey?: string }) {
  const t = useT();
  // Kept on the device until sent (UX review, rule 12).
  const [criteria, setCriteria] = useDraft<Record<string, number>>(`${draftKey}:criteria`, {});
  const [comment, setComment] = useDraft(`${draftKey}:comment`, '');
  const items = REVIEW_CRITERIA[role];
  const complete = items.every((c) => criteria[c.key]);
  return (
    <View style={styles.form}>
      <Text variant="callout" color="textMuted" align="center">
        Notez {otherName} de 1 à 5 sur chaque critère.
      </Text>
      {items.map((c) => (
        <View key={c.key} style={styles.criterion}>
          <Text variant="bodyStrong" style={styles.flex}>
            {c.label}
          </Text>
          <View style={styles.stars}>
            {[1, 2, 3, 4, 5].map((i) => (
              <Tappable
                key={i}
                accessibilityRole="button"
                accessibilityLabel={`${t(c.label)} : ${t('{0} sur 5').replace('{0}', String(i))}`}
                hitSlop={4}
                onPress={() => setCriteria({ ...criteria, [c.key]: i })}
                testID={`review-${c.key}-${i}`}>
                <Icon name={i <= (criteria[c.key] ?? 0) ? 'mci:star' : 'mci:star-outline'} size={28} color="accent" />
              </Tappable>
            ))}
          </View>
        </View>
      ))}
      <Input label="Commentaire (facultatif)" value={comment} onChangeText={setComment} multiline maxLength={1000} testID="review-comment" />
      <Button label="Publier mon avis" disabled={!complete} onPress={() => onSubmit(criteria, comment)} testID="review-submit" />
    </View>
  );
}

const styles = themedStyles(() => ({
  wrap: { paddingHorizontal: spacing.md, marginVertical: spacing.sm, alignItems: 'center' },
  card: { width: '100%', maxWidth: 420, backgroundColor: colors.surface, borderRadius: radius.lg, ...shadow.card, padding: spacing.lg, gap: spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  icon: { width: 40, height: 40, borderRadius: radius.pill, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  stars: { flexDirection: 'row', gap: 2 },
  comment: { fontStyle: 'italic' },
  form: { gap: spacing.lg },
  criterion: { gap: spacing.sm },
}));

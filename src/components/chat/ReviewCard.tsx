import { useState } from 'react';
import { View } from 'react-native';

import { Button, Icon, Input, Text, Tappable, ConcentricView } from '@/components/ui';
import type { ChatParty, MissionChat } from '@/features/chat/types';
import { REVIEW_CRITERIA, REVIEW_PUBLISH_DAYS } from '@/features/reviews/criteria';
import { colors, radius, shadow, spacing, themedStyles } from '@/theme';
import { useDraft } from '@/store/drafts';
import { useT } from '@/i18n';
import type { Currency } from '@/domain/types';
import { formatMoney } from '@/features/pricing/pricing';
import type { TipSettings } from '@/features/tips/tips';

import { TipPicker, tipReady, type TipChoice } from './TipPicker';

/** The Owner can still tip (real account, payments on, mission ended less than 14 days ago, no tip yet). */
export type TipOffer = { currency: Currency; settings: TipSettings; sitterName: string };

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

type CardProps = { chat: MissionChat; me: ChatParty; otherName: string; onReview: () => void; onTip?: () => void };

/** Shown in the chat once the mission is completed. Reviews stay hidden until both are in (or 14 days). */
export function ReviewCard({ chat, me, otherName, onReview, onTip }: CardProps) {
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
            {onTip ? <Button label="Donner un pourboire" icon="heart" size="sm" variant="secondary" onPress={onTip} testID="tip-open" /> : null}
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
            {onTip ? <Button label="Donner un pourboire" icon="heart" size="sm" variant="secondary" onPress={onTip} testID="tip-open" /> : null}
          </>
        )}
      </ConcentricView>
    </View>
  );
}

/** Review form: 4 criteria with tappable stars + optional comment, and the Owner's tip (19/12/2026). */
export function ReviewForm({
  role,
  otherName,
  onSubmit,
  draftKey = 'review:none',
  tip,
}: {
  role: ChatParty;
  otherName: string;
  onSubmit: (c: Record<string, number>, comment: string, tipCents?: number) => void;
  draftKey?: string;
  tip?: TipOffer;
}) {
  const t = useT();
  const [tipChoice, setTipChoice] = useState<TipChoice>();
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
      {tip ? <TipPicker value={tipChoice} onChange={setTipChoice} currency={tip.currency} settings={tip.settings} sitterName={tip.sitterName} /> : null}
      <Button
        label={tip && tipChoice && tipReady(tipChoice) ? t('Publier mon avis · payer {0}').replace('{0}', formatMoney(tipChoice, tip.currency)) : 'Publier mon avis'}
        disabled={!complete || (tipChoice !== undefined && !tipReady(tipChoice))}
        onPress={() => onSubmit(criteria, comment, tip && tipChoice && tipReady(tipChoice) ? tipChoice : undefined)}
        testID="review-submit"
      />
    </View>
  );
}

/** A tip on its own (the review is already there, or the Stripe page was left). */
export function TipForm({ tip, onPay }: { tip: TipOffer; onPay: (cents: number) => void }) {
  const t = useT();
  const [choice, setChoice] = useState<TipChoice>();
  const ready = !!choice && tipReady(choice);
  return (
    <View style={styles.form}>
      <TipPicker value={choice} onChange={setChoice} currency={tip.currency} settings={tip.settings} sitterName={tip.sitterName} />
      <Button
        label={ready ? t('Payer {0}').replace('{0}', formatMoney(choice, tip.currency)) : 'Choisir un montant'}
        disabled={!ready}
        onPress={() => ready && onPay(choice)}
        testID="tip-pay"
      />
    </View>
  );
}

/** The paid tip in the chat: « Pourboire envoyé » for the Owner, « Pourboire reçu » for the Pet Sitter. */
export function TipCard({ chat, me, sitterName, ownerName }: { chat: MissionChat; me: ChatParty; sitterName: string; ownerName: string }) {
  const t = useT();
  const tip = chat.tip;
  if (!tip) return null;
  const money = (c: number) => formatMoney(c, tip.currency);
  return (
    <View style={styles.wrap}>
      <ConcentricView style={styles.card} testID={me === 'owner' ? 'tip-sent' : 'tip-received'}>
        <View style={styles.head}>
          <View style={styles.icon}>
            <Icon name="heart" size={20} color="accentStrong" />
          </View>
          <View style={styles.flex}>
            <Text variant="label" color="textMuted">
              {me === 'owner' ? 'Pourboire envoyé' : 'Pourboire reçu'}
            </Text>
            <Text variant="title">{me === 'owner' ? t('Merci pour {0} !').replace('{0}', sitterName) : t('{0} vous remercie').replace('{0}', ownerName)}</Text>
          </View>
        </View>
        <Text variant="displayM">{me === 'owner' ? money(tip.amountCents) : `+ ${money(tip.netCents)}`}</Text>
        <Text variant="callout" color="textMuted">
          {me === 'owner'
            ? t('{0} reçoit {1} ({2} de frais de paiement).').replace('{0}', sitterName).replace('{1}', money(tip.netCents)).replace('{2}', money(tip.feeCents))
            : t('{0} de {1}, moins {2} de frais de paiement. Aucune commission. Dans votre portefeuille.')
                .replace('{0}', money(tip.amountCents))
                .replace('{1}', ownerName)
                .replace('{2}', money(tip.feeCents))}
        </Text>
      </ConcentricView>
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

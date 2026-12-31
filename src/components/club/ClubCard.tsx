import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { Icon, type IconName, Tappable, Text } from '@/components/ui';
import { colors, gradients, radius, shadow, spacing, themedStyles } from '@/theme';

const PHOTO = require('@/assets/images/signup/paywall-club.jpg');
const PAD = spacing.md;

/** The three figures of the Club, the same as the end-of-signup offer. */
const FIGURES: { icon: IconName; value: string; raw?: boolean; label: string }[] = [
  { icon: 'percent', value: '2 %', raw: true, label: 'de frais' },
  { icon: 'shield', value: '100 %', raw: true, label: 'remboursé' },
  { icon: 'calendar-heart', value: 'Agenda', label: 'des Pet Sitters' },
];

/**
 * Entry to the Owner Club on the Owner's Profile (version A chosen by the founder on 31/12/2026): the Club photo with the
 * gold « Owner Club » label and « Partez l'esprit léger », the three figures on one line with thin dividers (3a, same day), then the gold « Découvrir l'Owner Club ».
 */
export function ClubCard({ onPress }: { onPress: () => void }) {
  return (
    <Tappable accessibilityRole="button" accessibilityLabel="Découvrir l’Owner Club" onPress={onPress} style={styles.card} testID="profile-club">
      <View style={styles.hero}>
        <Image source={PHOTO} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={{ top: '40%', left: '50%' }} accessibilityIgnoresInvertColors />
        <LinearGradient colors={gradients.clubCardShade} locations={[0.35, 1]} style={StyleSheet.absoluteFill} />
        <View style={styles.tag}>
          <Icon name="crown" size={14} color="goldLight" />
          <Text variant="label" color="goldLight" raw>
            Owner Club
          </Text>
        </View>
        <Text variant="title" color="textInverse" style={styles.title}>
          Partez l’esprit léger
        </Text>
      </View>
      <View style={styles.body}>
        <View style={styles.figures}>
          {FIGURES.map((f, i) => (
            <View key={f.label} style={[styles.figure, i > 0 && styles.divided]}>
              <Icon name={f.icon} size={16} color={colors.actionText} />
              <Text variant="bodyStrong" color="primary" raw={f.raw} numberOfLines={1} adjustsFontSizeToFit>
                {f.value}
              </Text>
              <Text variant="caption" color="textMuted" align="center" numberOfLines={1} adjustsFontSizeToFit>
                {f.label}
              </Text>
            </View>
          ))}
        </View>
        <LinearGradient colors={gradients.gold} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={styles.cta}>
          <Text variant="bodyStrong" color="onGold">
            Découvrir l’Owner Club
          </Text>
        </LinearGradient>
      </View>
    </Tappable>
  );
}

const styles = themedStyles(() => ({
  card: { borderRadius: radius.xl, overflow: 'hidden', backgroundColor: colors.surface, ...shadow.card },
  hero: { height: 150, justifyContent: 'flex-end', padding: PAD },
  tag: { position: 'absolute', top: PAD, left: PAD, flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 5, paddingHorizontal: spacing.sm, borderRadius: radius.pill, backgroundColor: colors.clubTagGlass },
  title: { fontSize: 22 },
  body: { padding: PAD, gap: spacing.md },
  figures: { flexDirection: 'row' },
  figure: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: spacing.sm, paddingHorizontal: spacing.xs },
  divided: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.border },
  cta: { height: 50, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
}));

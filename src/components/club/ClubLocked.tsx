import { BlurView } from 'expo-blur';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { Button, Card, Icon, Text } from '@/components/ui';
import { isSupabaseConfigured } from '@/lib/supabase';
import { colors, spacing, themedStyles } from '@/theme';

/**
 * An Owner Club screen seen by a non-member: what it gives and the way to the Club (bought on the web for now),
 * above a **greyed preview** of the real tool (founder's request, 06/12/2026: every Club option opens, greyed):
 * blurred, dimmed and not touchable.
 */
export function ClubLocked({ title, perks, note, preview, testID }: { title: string; perks: string[]; note?: string; preview?: ReactNode; testID?: string }) {
  // The card sits ON the preview: the top of the real screen (a total, the first days…) is hidden behind it, and the
  // rest shows below, heavily blurred (founder's request, 06/12/2026: « on voit trop »).
  const [cardHeight, setCardHeight] = useState(0);
  const card = (
    <Card style={[styles.card, preview ? styles.cardOver : null]} testID={testID} onLayout={preview ? (e) => setCardHeight(e.nativeEvent.layout.height) : undefined}>
      {/* The screen's header already carries the one Club seal (one seal per screen, as for Pro). */}
      <Text variant="title">{title}</Text>
      {note ? (
        <Text variant="callout" color="accentStrong" testID={testID ? `${testID}-note` : undefined}>
          {note}
        </Text>
      ) : null}
      {perks.map((line) => (
        <View key={line} style={styles.row}>
          <Icon name="check" size={16} color="success" />
          <Text variant="callout" style={styles.flex}>
            {line}
          </Text>
        </View>
      ))}
      {Platform.OS === 'web' || !isSupabaseConfigured ? (
        <Button label="Découvrir l’Owner Club" icon="mci:crown" variant="accent" onPress={() => router.push('/owner-club')} testID={testID ? `${testID}-cta` : undefined} />
      ) : null}
    </Card>
  );
  if (!preview) return card;
  return (
    <View style={[styles.wrap, { minHeight: cardHeight + spacing.xl }]}>
      <View style={styles.preview} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID={testID ? `${testID}-preview` : undefined}>
        <View style={styles.previewInner}>{preview}</View>
        <BlurView intensity={30} tint="light" style={StyleSheet.absoluteFill} />
      </View>
      {card}
    </View>
  );
}

const styles = themedStyles(() => ({
  wrap: { position: 'relative' },
  card: { gap: spacing.md, backgroundColor: colors.accentSoft, borderColor: colors.accent },
  cardOver: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  preview: { overflow: 'hidden' },
  previewInner: { opacity: 0.45, gap: spacing.md },
}));

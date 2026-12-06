import { BlurView } from 'expo-blur';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { Button, Card, Icon, Text } from '@/components/ui';
import { isSupabaseConfigured } from '@/lib/supabase';
import { colors, spacing } from '@/theme';

/**
 * An Owner Club screen seen by a non-member: what it gives and the way to the Club (bought on the web for now),
 * above a **greyed preview** of the real tool (founder's request, 06/12/2026: every Club option opens, greyed):
 * blurred, dimmed and not touchable.
 */
export function ClubLocked({ title, perks, note, preview, testID }: { title: string; perks: string[]; note?: string; preview?: ReactNode; testID?: string }) {
  return (
    <View style={styles.wrap}>
      <Card style={styles.card} testID={testID}>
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
      {preview ? (
        <View style={styles.preview} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID={testID ? `${testID}-preview` : undefined}>
          <View style={styles.previewInner}>{preview}</View>
          <BlurView intensity={14} tint="light" style={StyleSheet.absoluteFill} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  card: { gap: spacing.md, backgroundColor: colors.accentSoft, borderColor: colors.accent },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  preview: { overflow: 'hidden' },
  previewInner: { opacity: 0.5, gap: spacing.md },
});

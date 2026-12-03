import { router } from 'expo-router';
import { Platform, StyleSheet, View } from 'react-native';

import { Button, Card, Icon, Text } from '@/components/ui';
import { isSupabaseConfigured } from '@/lib/supabase';
import { spacing } from '@/theme';

/** An Owner Club screen seen by a non-member: what it gives, and the way to the Club (bought on the web for now). */
export function ClubLocked({ title, perks, note, testID }: { title: string; perks: string[]; note?: string; testID?: string }) {
  return (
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
        <Button label="Découvrir l’Owner Club" icon="mci:crown" onPress={() => router.push('/owner-club')} testID={testID ? `${testID}-cta` : undefined} />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
});

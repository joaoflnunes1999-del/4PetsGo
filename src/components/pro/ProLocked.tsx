import { router } from 'expo-router';
import { Platform, StyleSheet, View } from 'react-native';

import { Button, Card, Icon, Text } from '@/components/ui';
import { isSupabaseConfigured } from '@/lib/supabase';
import { spacing } from '@/theme';

/** A Pro screen seen by a free Pet Sitter: what it gives, and the way to 4PetsGo Pro (bought on the web for now). */
export function ProLocked({ title, perks, testID }: { title: string; perks: string[]; testID?: string }) {
  return (
    <Card style={styles.card} testID={testID}>
      {/* The screen's header already carries the one Pro seal (founder's rule: one seal per screen). */}
      <Text variant="title">{title}</Text>
      {perks.map((line) => (
        <View key={line} style={styles.row}>
          <Icon name="check" size={16} color="success" />
          <Text variant="callout" style={styles.flex}>
            {line}
          </Text>
        </View>
      ))}
      {Platform.OS === 'web' || !isSupabaseConfigured ? <Button label="Découvrir 4PetsGo Plus" icon="mci:check-decagram" onPress={() => router.push('/pro')} testID={testID ? `${testID}-cta` : undefined} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
});

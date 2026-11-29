import { StyleSheet, View } from 'react-native';

import { Chip, Icon, Text } from '@/components/ui';
import type { Country } from '@/domain/types';
import { CITIES } from '@/features/sitters/cities';
import { deviceCountries } from '@/lib/deviceRegion';
import { spacing } from '@/theme';

const LABEL: Record<Country, string> = { FR: 'France', CH: 'Suisse' };

export function CityPicker({ value, onChange }: { value?: string; onChange: (id: string) => void }) {
  return (
    <View style={styles.wrap}>
      {/* The device's country (system region setting) comes first. */}
      {deviceCountries().map((country) => (
        <View key={country} style={styles.group}>
          <View style={styles.country}>
            <Icon name="map-pin" size={14} color="textMuted" />
            <Text variant="label" color="textMuted">
              {LABEL[country]}
            </Text>
          </View>
          <View style={styles.chips}>
            {CITIES.filter((c) => c.country === country).map((c) => (
              <Chip key={c.id} label={c.name} selected={value === c.id} onPress={() => onChange(c.id)} testID={`city-${c.id}`} />
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.lg },
  country: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  group: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});

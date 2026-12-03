import { View } from 'react-native';

import { Badge } from '@/components/ui';

/** The green « Pro » seal (one per screen: on the group of what 4PetsGo Pro unlocks, founder's request 03/12/2026). */
export function ProBadge({ testID }: { testID?: string }) {
  return (
    <View testID={testID} accessibilityLabel="4PetsGo Pro">
      <Badge label="Pro" tone="pro" />
    </View>
  );
}

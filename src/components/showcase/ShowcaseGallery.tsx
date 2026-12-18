import { useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';

import { Icon, RevealImage, Tappable } from '@/components/ui';
import type { ShowcasePhoto } from '@/lib/remote';
import { colors, radius, spacing, themedStyles } from '@/theme';

/** Square photos, 3 per row; with `onRemove`, each carries a small « × » (the member's own showcase). */
export function ShowcaseGallery({ photos, onRemove, testID }: { photos: ShowcasePhoto[]; onRemove?: (p: ShowcasePhoto) => void; testID?: string }) {
  const [width, setWidth] = useState(0);
  const size = width ? Math.floor((width - spacing.sm * 2) / 3) : 0;
  return (
    <View style={styles.grid} onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)} testID={testID}>
      {size
        ? photos.map((p) => (
            <View key={p.id} style={{ width: size, height: size }} testID={`showcase-photo-${p.id}`}>
              <RevealImage source={p.uri} style={[styles.photo, { width: size, height: size }]} />
              {onRemove ? (
                <Tappable accessibilityRole="button" accessibilityLabel="Retirer cette photo" onPress={() => onRemove(p)} style={styles.remove} testID={`showcase-remove-${p.id}`}>
                  <Icon name="trash-2" size={14} color="textInverse" />
                </Tappable>
              ) : null}
            </View>
          ))
        : null}
    </View>
  );
}

const styles = themedStyles(() => ({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  photo: { borderRadius: radius.md },
  remove: {
    position: 'absolute',
    top: spacing.xs,
    right: spacing.xs,
    width: 28,
    height: 28,
    borderRadius: radius.pill,
    backgroundColor: colors.scrim,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));

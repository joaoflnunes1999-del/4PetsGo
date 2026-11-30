import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon, Tappable } from '@/components/ui';
import type { PetPhoto } from '@/domain/types';
import { colors, layout, motion, radius } from '@/theme';

type Props = {
  photos: PetPhoto[];
  onOpen: (index: number) => void;
  /** Selection mode: tapping toggles a photo instead of opening it. */
  selecting?: boolean;
  selectedIds?: string[];
  onToggle?: (id: string) => void;
  /** Long press: start selecting from this photo. */
  onLongPress?: (id: string) => void;
};

/**
 * Square grid, 3 per row (4 on wide screens), newest first. The tile size comes from the grid's own
 * measured width (not the window), so the rows stay centred and edge to edge in any container.
 */
export function GalleryGrid({ photos, onOpen, selecting, selectedIds = [], onToggle, onLongPress }: Props) {
  const [width, setWidth] = useState(0);
  const columns = width > 700 ? 4 : layout.galleryColumns;
  const size = width ? Math.floor((width - layout.galleryGap * (columns - 1)) / columns) : 0;
  // Spread the rounding remainder so the last column ends exactly at the right edge.
  const gap = width ? (width - size * columns) / (columns - 1) : layout.galleryGap;
  return (
    <View style={styles.grid} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} testID="gallery-grid">
      {size
        ? photos.map((p, i) => {
            const selected = selectedIds.includes(p.id);
            return (
              <Tappable
                key={p.id}
                testID={`gallery-photo-${i}`}
                accessibilityRole={selecting ? 'checkbox' : 'imagebutton'}
                accessibilityState={selecting ? { checked: selected } : undefined}
                accessibilityLabel={p.caption ? `Photo : ${p.caption}` : `Photo ${i + 1}`}
                onPress={() => (selecting ? onToggle?.(p.id) : onOpen(i))}
                onLongPress={onLongPress ? () => onLongPress(p.id) : undefined}
                accessibilityHint={selecting ? undefined : 'Appui long pour sélectionner'}
                style={{ marginRight: (i + 1) % columns === 0 ? 0 : gap, marginBottom: gap }}>
                <Image
                  source={{ uri: p.uri }}
                  style={[styles.photo, { width: size, height: size }, selecting && !selected ? styles.dimmed : null]}
                  contentFit="cover"
                  transition={motion.imageFade}
                  recyclingKey={p.id}
                />
                {selecting ? (
                  <View style={[styles.check, selected ? styles.checkOn : null]}>
                    {selected ? <Icon name="check" size={14} color="textInverse" /> : null}
                  </View>
                ) : null}
              </Tappable>
            );
          })
        : null}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', width: '100%' },
  photo: { backgroundColor: colors.surfaceMuted },
  dimmed: { opacity: 0.75 },
  check: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 24,
    height: 24,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.textInverse,
    backgroundColor: 'rgba(0,0,0,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: colors.primary, borderColor: colors.textInverse },
});

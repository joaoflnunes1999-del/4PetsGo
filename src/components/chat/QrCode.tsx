import { useMemo } from 'react';
import { View } from 'react-native';

import { qrRuns } from '@/features/chat/qrCode';
import { colors, radius, spacing, themedStyles } from '@/theme';

/** A mission code as a QR code (features/chat/qrCode), drawn with a few rectangles: no image, no network. */
export function QrCode({ code, size = 190, testID }: { code: string; size?: number; testID?: string }) {
  const { size: n, runs } = useMemo(() => qrRuns(code), [code]);
  const cell = size / n;
  return (
    <View style={styles.frame} accessibilityRole="image" accessibilityLabel="QR code" testID={testID}>
      <View style={{ width: size, height: size }}>
        {runs.map((r) => (
          <View key={`${r.x}-${r.y}`} style={[styles.dark, { left: r.x * cell, top: r.y * cell, width: r.w * cell + 0.5, height: cell + 0.5 }]} />
        ))}
      </View>
    </View>
  );
}

const styles = themedStyles(() => ({
  frame: {
    alignSelf: 'center',
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  dark: { position: 'absolute', backgroundColor: colors.qrInk },
}));

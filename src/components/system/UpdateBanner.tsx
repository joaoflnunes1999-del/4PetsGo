import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Icon, PopIn, Text, ConcentricView } from '@/components/ui';
import { colors, layout, radius, shadow, spacing, themedStyles } from '@/theme';

const BUILD = process.env.EXPO_PUBLIC_BUILD_ID;

/**
 * Web app: a tab left open keeps running the version it loaded. When a new one is published (version.json written
 * by scripts/build-web-app.mjs), a banner offers to update (founder's bug report of 02/12/2026: a request was sent
 * by a tab still running the previous version). Checked when the app opens and each time the tab comes back to the
 * foreground (no timer).
 */
export function UpdateBanner() {
  const insets = useSafeAreaInsets();
  const [stale, setStale] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'web' || !BUILD || typeof window === 'undefined') return;
    let alive = true;
    const check = () =>
      fetch('/version.json', { cache: 'no-store' })
        .then((r) => r.json())
        .then((v: { build?: string }) => alive && !!v.build && v.build !== BUILD && setStale(true))
        .catch(() => {});
    const onVisible = () => document.visibilityState === 'visible' && check();
    document.addEventListener('visibilitychange', onVisible);
    check();
    return () => {
      alive = false;
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);
  if (!stale) return null;
  return (
    <PopIn style={[styles.wrap, { bottom: insets.bottom + spacing.lg }]} pointerEvents="box-none">
      <ConcentricView style={styles.card} testID="update-banner">
        <Icon name="refresh-cw" size={18} color="primary" />
        <Text variant="callout" style={styles.flex}>
          Une nouvelle version de 4PetsGo est disponible.
        </Text>
        <Button label="Mettre à jour" size="sm" onPress={() => window.location.reload()} testID="update-reload" />
      </ConcentricView>
    </PopIn>
  );
}

const styles = themedStyles(() => ({
  flex: { flex: 1 },
  wrap: { position: 'absolute', left: layout.screenPadding, right: layout.screenPadding, alignItems: 'center', zIndex: 60 },
  card: { width: '100%', maxWidth: 480, flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.surface, ...shadow.floating },
}));

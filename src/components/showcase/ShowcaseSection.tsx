import { useState } from 'react';
import type { ShowcasePhoto } from '@/lib/remote';
import { StyleSheet, View } from 'react-native';

import { ProBadge } from '@/components/pro/ProBadge';
import { ProLocked } from '@/components/pro/ProLocked';
import { Button, Card, ConfirmSheet, Text } from '@/components/ui';
import { isProActive } from '@/features/pro/pro';
import { useAppStore } from '@/store/useAppStore';
import { spacing } from '@/theme';

import { ShowcaseGallery } from './ShowcaseGallery';
import { SHOWCASE_MAX, useShowcase, useShowcaseEditor } from './useShowcase';

const PERKS = [
  'Des stories vues 24 h par les propriétaires à moins de 30 km',
  'Une galerie de 12 photos sur votre profil public',
  'Vos extras : bain, transport chez le vétérinaire, médicaments, injections',
  'Chaque extra a son propre prix dans la demande',
];

/**
 * « Ma vitrine » (4PetsGo Pro, founder's decisions of 03/12/2026): the photos shown on the public profile. Shown inside
 * the Profile, under the wallet, since 08/12/2026 (no showcase screen any more). The extras are in the profile editor,
 * after the presentation, and stories are published from the « + » of the Accueil story row (founder's requests, 08/12/2026).
 */
export function ShowcaseSection() {
  const sitter = useAppStore((s) => s.mySitter);
  const { photos } = useShowcase(sitter?.id);
  const editor = useShowcaseEditor();
  // Removing a photo asks first, in red (UX review, rule 14).
  const [toRemove, setToRemove] = useState<ShowcasePhoto>();

  const title = (
    <View style={styles.row}>
      <Text variant="title" style={styles.flex}>
        Ma vitrine
      </Text>
      <ProBadge />
    </View>
  );
  if (!sitter) return null;
  if (!isProActive(sitter.proUntil)) {
    return (
      <View style={styles.stack} testID="showcase-section">
        {title}
        <ProLocked title="Ma vitrine avec 4PetsGo Pro" perks={PERKS} testID="showcase-locked" />
      </View>
    );
  }
  return (
    <View style={styles.stack} testID="showcase-section">
      {title}
      <View style={styles.stack} testID="showcase">
        <Card style={styles.card}>
          <View style={styles.row}>
            <Text variant="title" style={styles.flex}>
              Mes photos
            </Text>
            <Text variant="callout" color="textMuted" raw testID="showcase-count">
              {`${photos.length} / ${SHOWCASE_MAX}`}
            </Text>
          </View>
          <Text variant="caption" color="textMuted">
            Vos gardes, votre logement, votre jardin : les propriétaires les voient sur votre profil.
          </Text>
          {photos.length ? <ShowcaseGallery photos={photos} onRemove={setToRemove} testID="showcase-gallery" /> : null}
          {photos.length < SHOWCASE_MAX ? (
            <Button label="Ajouter des photos" variant="secondary" icon="plus" onPress={editor.add} loading={editor.busy} testID="showcase-add" />
          ) : null}
          {editor.error ? (
            <Text variant="callout" color="danger">
              {editor.error}
            </Text>
          ) : null}
        </Card>
      </View>
      <ConfirmSheet
        visible={!!toRemove}
        title="Retirer cette photo ?"
        message="Elle disparaît de votre vitrine et de votre profil public."
        confirmLabel="Retirer"
        destructive
        onConfirm={() => {
          if (toRemove) void editor.remove(toRemove);
          setToRemove(undefined);
        }}
        onClose={() => setToRemove(undefined)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: spacing.md },
  card: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
});

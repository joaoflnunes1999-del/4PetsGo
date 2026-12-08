import { Image } from 'expo-image';
import { useState } from 'react';
import type { ShowcasePhoto } from '@/lib/remote';
import { StyleSheet, View } from 'react-native';

import { ProBadge } from '@/components/pro/ProBadge';
import { ProLocked } from '@/components/pro/ProLocked';
import { Button, Card, ConfirmSheet, Icon, Sheet, Tappable, Text } from '@/components/ui';
import { EXTRAS, type ExtraKey } from '@/features/extras/extras';
import { hoursLeft } from '@/features/photos/stories';
import { isProActive } from '@/features/pro/pro';
import { useAppStore } from '@/store/useAppStore';
import { colors, radius, spacing } from '@/theme';

import { ShowcaseGallery } from './ShowcaseGallery';
import { SHOWCASE_MAX, STORIES_MAX, useShowcase, useShowcaseEditor } from './useShowcase';

const PERKS = [
  'Des stories vues 24 h par les propriétaires à moins de 30 km',
  'Une galerie de 12 photos sur votre profil public',
  'Vos extras : bain, transport chez le vétérinaire, médicaments, injections',
  'Chaque extra a son propre prix dans la demande',
];

/**
 * « Ma vitrine » (4PetsGo Pro, founder's decisions of 03/12/2026): the stories (08/12/2026: only Pros publish, seen
 * 24 h in the feed of the members within 30 km), the paid extras the Pet Sitter offers and the photos shown on the
 * public profile. Extras carry no price here: each is priced in the request, like the stay. Shown inside the Profile,
 * under the wallet, since 08/12/2026 (no showcase screen any more).
 */
export function ShowcaseSection() {
  const sitter = useAppStore((s) => s.mySitter);
  const { photos, stories } = useShowcase(sitter?.id);
  const editor = useShowcaseEditor();
  // Removing a photo asks first, in red (UX review, rule 14).
  const [toRemove, setToRemove] = useState<ShowcasePhoto>();
  const [draft, setDraft] = useState<ExtraKey[]>();
  const [saved, setSaved] = useState(false);
  // Who sees the stories: behind an "i" (founder's request, 08/12/2026).
  const [storiesInfo, setStoriesInfo] = useState(false);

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
  const extras = draft ?? sitter.extras ?? [];
  const toggle = (k: ExtraKey) => {
    setSaved(false);
    setDraft(extras.includes(k) ? extras.filter((x) => x !== k) : [...extras, k]);
  };
  const changed = draft !== undefined && [...draft].sort().join() !== [...(sitter.extras ?? [])].sort().join();

  return (
    <View style={styles.stack} testID="showcase-section">
      {title}
      <View style={styles.stack} testID="showcase">
        <Card style={styles.card} testID="showcase-stories">
          <View style={styles.row}>
            <Text variant="title" style={styles.flex}>
              Mes stories
            </Text>
            <Text variant="callout" color="textMuted" raw testID="showcase-stories-count">
              {`${stories.length} / ${STORIES_MAX}`}
            </Text>
            <Tappable accessibilityRole="button" accessibilityLabel="Qui voit mes stories ?" onPress={() => setStoriesInfo(true)} style={styles.info} testID="showcase-stories-info">
              <Icon name="info" size={18} color="textMuted" />
            </Tappable>
          </View>
          {stories.length ? (
            <View style={styles.stories}>
              {stories.map((st) => (
                <Tappable key={st.id} accessibilityRole="button" accessibilityLabel="Retirer cette story" onPress={() => setToRemove(st)} style={styles.story} testID={`showcase-story-${st.id}`}>
                  <Image source={{ uri: st.uri }} style={styles.storyImg} contentFit="cover" />
                  <Text variant="caption" color="textMuted">
                    {`encore ${hoursLeft(st.expiresAt ?? '')} h`}
                  </Text>
                </Tappable>
              ))}
            </View>
          ) : null}
          {stories.length < STORIES_MAX ? (
            <Button label="Publier une story" variant="secondary" icon="plus" onPress={() => void editor.addStory()} loading={editor.busy} testID="showcase-add-story" />
          ) : null}
        </Card>

        {/* Extras first and compact (founder's request, 04/12/2026): a 2-column grid, the save button beside the title. */}
        <Card style={styles.extrasCard} testID="showcase-extras">
          <View style={styles.row}>
            <Text variant="title" style={styles.flex}>
              Mes extras
            </Text>
            <Button
              label="Enregistrer"
              size="sm"
              fullWidth={false}
              onPress={() => {
                useAppStore.getState().updateMySitter({ extras: EXTRAS.map((e) => e.key).filter((k) => extras.includes(k)) });
                setDraft(undefined);
                setSaved(true);
              }}
              disabled={!changed}
              testID="showcase-extras-save"
            />
          </View>
          <Text variant="caption" color="textMuted">
            Le propriétaire choisit ses extras dans sa demande et propose un prix pour chacun, comme pour la garde. Vous répondez avec vos prix.
          </Text>
          <View style={styles.extrasGrid}>
            {EXTRAS.map((e) => {
              const on = extras.includes(e.key);
              return (
                <Tappable
                  key={e.key}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={e.label}
                  onPress={() => toggle(e.key)}
                  style={[styles.extra, on && styles.extraOn]}
                  testID={`showcase-extra-${e.key}`}>
                  <Icon name={e.icon} size={18} color="primary" />
                  <View style={styles.flex}>
                    <Text variant="label" numberOfLines={2}>
                      {e.label}
                    </Text>
                    <Text variant="caption" color="textMuted" numberOfLines={1}>
                      {e.kind === 'unit' ? 'Payé à l’unité' : 'Un prix pour tout le séjour'}
                    </Text>
                  </View>
                  <Icon name={on ? 'check-circle' : 'circle'} size={18} color={on ? 'primary' : 'textSubtle'} />
                </Tappable>
              );
            })}
          </View>
          {saved ? (
            <Text variant="caption" color="success" testID="showcase-extras-saved">
              Extras enregistrés.
            </Text>
          ) : null}
        </Card>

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
      <Sheet visible={storiesInfo} onClose={() => setStoriesInfo(false)} title="Mes stories">
        <View style={styles.infoBody}>
          <Icon name="clock" size={28} color="textMuted" />
          <Text variant="body" align="center">
            Montrez votre travail : les propriétaires et les Pet Sitters à moins de 30 km voient vos stories pendant 24 h.
          </Text>
        </View>
        <Button label="Compris" variant="secondary" onPress={() => setStoriesInfo(false)} testID="showcase-stories-info-ok" />
      </Sheet>
      <ConfirmSheet
        visible={!!toRemove}
        title={toRemove?.kind === 'story' ? 'Retirer cette story ?' : 'Retirer cette photo ?'}
        message={toRemove?.kind === 'story' ? 'Elle disparaît du fil tout de suite.' : 'Elle disparaît de votre vitrine et de votre profil public.'}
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
  info: { width: 32, height: 32, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceMuted },
  infoBody: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  flex: { flex: 1 },
  extrasCard: { gap: spacing.sm },
  stories: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  story: { alignItems: 'center', gap: 4 },
  storyImg: { width: 64, height: 64, borderRadius: radius.pill, borderWidth: 3, borderColor: colors.accent },
  extrasGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing.xs },
  extra: {
    width: '49%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  extraOn: { borderColor: colors.primary, backgroundColor: colors.brandSurface },
});

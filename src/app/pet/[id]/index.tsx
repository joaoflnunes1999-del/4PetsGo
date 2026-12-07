import { router, useLocalSearchParams } from 'expo-router';
import { currentLanguage, tr } from '@/i18n';
import * as Clipboard from 'expo-clipboard';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Dimensions, Share, StyleSheet, View, type GestureResponderEvent } from 'react-native';

import { expand, measure, rememberOrigin } from '@/components/motion/ExpandHost';
import { GalleryGrid } from '@/components/pets/GalleryGrid';
import { PetAvatar } from '@/components/pets/PetAvatar';
import { ClubSkin } from '@/components/club/ClubSkin';
import { isClubActive } from '@/features/club/club';
import { activeStories, hoursLeft, PROFILE_PHOTO_LIMIT, profilePhotos, storyExpiry } from '@/features/photos/stories';
import { usePhotoPicker } from '@/components/pets/usePhotoPicker';
import {
  ActionSheet,
  Button,
  Card,
  ConfirmSheet,
  EmptyState,
  Icon,
  Screen,
  Sheet,
  Tappable,
  Text,
} from '@/components/ui';
import type { PetProfile } from '@/domain/types';
import { petHandle } from '@/features/owners/handle';
import { formatAge } from '@/features/pets/age';
import { containRect } from '@/features/motion/expand';
import { getBreed } from '@/features/pets/breeds';
import { useAppStore } from '@/store/useAppStore';
import { useIsWide } from '@/lib/useBreakpoint';
import { colors, layout, radius, spacing } from '@/theme';
import type { PetSection } from '@/components/pets/PetInfoSection';


type Step = { key: string; label: string; done: boolean; section?: PetSection };


/** What makes a profile useful to a Pet Sitter, in the order an owner usually fills it. */
function checklistSteps(pet: PetProfile, photoCount: number): Step[] {
  const p = pet.personality;
  const r = pet.routine;
  return [
    { key: 'photos', label: 'Ajouter des photos', done: photoCount > 0 },
    {
      key: 'personality',
      label: 'Décrire sa personnalité',
      done: p.traits.length > 0 || !!p.energy,
      section: 'personality',
    },
    {
      key: 'routine',
      label: 'Noter sa routine',
      done: !!(r.feeding || r.walks || r.sleep),
      section: 'routine',
    },
    {
      key: 'care',
      label: 'Renseigner ses soins',
      done: !!(pet.care.vetName || pet.care.medications.length),
      section: 'care',
    },
  ];
}

function ProfileChecklist({
  pet,
  photoCount,
  justCreated,
  onAddPhotos,
  onDismiss,
}: {
  pet: PetProfile;
  photoCount: number;
  justCreated: boolean;
  onAddPhotos: () => void;
  onDismiss: () => void;
}) {
  const steps = checklistSteps(pet, photoCount);
  const done = steps.filter((st) => st.done).length;
  const wide = useIsWide();
  return (
    <Card style={styles.checklist} testID="profile-checklist">
      {/* Compact and centred (founder's requests, 03/12/2026): title, progress, then the steps as an even grid. */}
      <View style={styles.checkHead}>
        <Text variant="title" align="center">
          {justCreated ? `Le profil de ${pet.name} est prêt` : `Complétez le profil de ${pet.name}`}
        </Text>
        <Text variant="caption" color="textMuted" align="center">
          Plus il est complet, mieux son Pet Sitter s’occupera de lui.
        </Text>
      </View>
      <View style={styles.progressRow}>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${(done / steps.length) * 100}%` }]} />
        </View>
        <Text variant="label" color="primary">
          {done}/{steps.length}
        </Text>
      </View>
      <View style={styles.steps}>
        {steps.map((st) => (
          <Tappable
            key={st.key}
            accessibilityRole="button"
            accessibilityState={{ checked: st.done }}
            disabled={st.done}
            onPress={() =>
              st.section
                ? router.push({
                    pathname: '/pet/[id]/edit',
                    params: { id: pet.id, section: st.section },
                  })
                : onAddPhotos()
            }
            style={[styles.step, { width: wide ? '23.5%' : '48.5%' }, st.done ? styles.stepIsDone : null]}
            testID={`checklist-${st.key}`}>
            <Icon name={st.done ? 'check-circle' : 'circle'} size={18} color={st.done ? 'success' : 'textSubtle'} />
            <Text variant="caption" align="center" color={st.done ? 'textMuted' : 'text'} style={st.done ? styles.stepDone : null}>
              {st.label}
            </Text>
          </Tappable>
        ))}
      </View>
      <View style={styles.checkActions}>
        {justCreated ? (
          <Button
            label="Trouver un Pet Sitter"
            size="sm"
            fullWidth={false}
            onPress={() => router.replace('/search')}
            testID="created-search"
          />
        ) : null}
        <Button label="Plus tard" size="sm" variant="ghost" fullWidth={false} onPress={onDismiss} />
      </View>
    </Card>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <Text variant="number">{value}</Text>
      <Text variant="caption" color="textMuted">
        {label}
      </Text>
    </View>
  );
}

export default function PetProfileScreen() {
  const { id, created, add } = useLocalSearchParams<{
    id: string;
    created?: string;
    /** `story`: opened from « Ma story » of the feed: the story sheet opens at once. */
    add?: string;
  }>();
  const pet = useAppStore((s) => s.pets.find((p) => p.id === id));
  const allPhotos = useAppStore((s) => s.photos);
  // The profile keeps 6 photos; stories live 24 h (founder's decision of 07/12/2026).
  const photos = useMemo(() => profilePhotos(allPhotos, id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [allPhotos, id]);
  const stories = useMemo(() => activeStories(allPhotos, id), [allPhotos, id]);
  const storyEnd = stories.map((s) => s.expiresAt ?? storyExpiry(s.createdAt)).sort().pop();
  const full = photos.length >= PROFILE_PHOTO_LIMIT;
  const [addKind, setAddKind] = useState<'profile' | 'story' | undefined>(add === 'story' ? 'story' : undefined);
  useEffect(() => useAppStore.getState().pruneStories(), []);
  const [shareOpen, setShareOpen] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [copied, setCopied] = useState(false);
  const owner = useAppStore((s) => s.owner);
  const [sheet, setSheet] = useState(false);
  const [showCreated, setShowCreated] = useState(created === '1');
  const [checklistHidden, setChecklistHidden] = useState(false);
  const picker = usePhotoPicker(id);

  if (!pet) {
    return (
      <Screen back>
        <EmptyState icon="search" title="Profil introuvable" body="Cet animal a peut-être été supprimé.">
          <Button label="Retour à mes animaux" onPress={() => router.replace('/pets')} />
        </EmptyState>
      </Screen>
    );
  }

  const age = formatAge(pet);
  const showChecklist = !checklistHidden && (showCreated || checklistSteps(pet, photos.length).some((st) => !st.done));
  const breed = getBreed(pet.breedId);
  const handle = petHandle(pet.name, owner?.handle ?? 'membre');
  const copy = async () => {
    await Clipboard.setStringAsync(handle);
    setCopied(true);
  };
  const share = async () => {
    try {
      await Share.share({
        message: tr(`Découvrez ${pet.name} sur 4PetsGo : ${handle}`, currentLanguage()),
      });
    } catch {
      await copy(); // no system share sheet (e.g. some browsers): the handle is copied instead
    }
  };
  // The tapped tile grows into the full-screen viewer, and shrinks back into place on close (UX law 2).
  const openViewer = async (index: number, e?: GestureResponderEvent) => {
    const go = () => router.push({ pathname: '/pet/[id]/photo', params: { id: pet.id, index: String(index) } });
    const photo = photos[index];
    const from = await measure(e?.currentTarget);
    if (!photo || !from) return go();
    rememberOrigin(photo.id, from);
    const { width, height } = Dimensions.get('window');
    expand({ from, to: containRect(photo.width, photo.height, width, height), image: photo.uri, radiusFrom: 0, radiusTo: 0, backdrop: 'in', go });
  };

  return (
    <Screen
      back
      title={pet.name}
      padded={false}
      footer={
        selecting ? (
          <View style={styles.selectBar}>
            <Button
              label="Annuler"
              variant="secondary"
              fullWidth={false}
              onPress={() => {
                setSelecting(false);
                setSelectedIds([]);
              }}
              style={styles.flex}
              testID="select-cancel"
            />
            <Button
              label={selectedIds.length ? `Supprimer (${selectedIds.length})` : 'Supprimer'}
              variant="danger"
              fullWidth={false}
              disabled={!selectedIds.length}
              onPress={() => setConfirmDelete(true)}
              style={styles.flex}
              testID="delete-selected"
            />
          </View>
        ) : undefined
      }
      headerRight={
        <View style={styles.headerIcons}>
          <Tappable
            accessibilityRole="button"
            accessibilityLabel="Ajouter des photos"
            hitSlop={layout.hitSlop}
            onPress={() => setSheet(true)}
            testID="add-photos">
            <Icon name="plus" size={24} />
          </Tappable>
          <Tappable
            accessibilityRole="button"
            accessibilityLabel="Partager le profil"
            hitSlop={layout.hitSlop}
            onPress={() => {
              setCopied(false);
              setShareOpen(true);
            }}
            testID="share-profile">
            <Icon name="share" size={20} />
          </Tappable>
          <Tappable
            accessibilityRole="button"
            accessibilityLabel="Modifier le profil"
            hitSlop={layout.hitSlop}
            onPress={() => router.push({ pathname: '/pet/[id]/edit', params: { id: pet.id, section: 'about' } })}>
            <Icon name="edit-2" size={20} />
          </Tappable>
        </View>
      }>
      <View style={styles.padded}>
        {showChecklist ? (
          <ProfileChecklist
            pet={pet}
            photoCount={photos.length}
            justCreated={showCreated}
            onAddPhotos={() => setSheet(true)}
            onDismiss={() => {
              setShowCreated(false);
              setChecklistHidden(true);
            }}
          />
        ) : null}

        <View style={styles.header}>
          <ClubSkin size={92} member={!!owner && isClubActive(owner)} testID="pet-club-skin">
            <PetAvatar pet={pet} size={92} />
          </ClubSkin>
          <View style={styles.stats}>
            <Stat value={String(photos.length)} label={photos.length > 1 ? 'photos' : 'photo'} />
            <Stat value={age ?? '—'} label="âge" />
            <Stat value={pet.weightKg ? `${String(pet.weightKg).replace('.', ',')} kg` : '—'} label="poids" />
          </View>
        </View>
        <View style={styles.identity}>
          <Text variant="displayM">{pet.name}</Text>
          <Text variant="callout" color="textMuted">
            {breed.name}
            {pet.sex ? ` · ${pet.sex === 'male' ? 'Mâle' : 'Femelle'}` : ''}
          </Text>
          {owner && isClubActive(owner) ? (
            <Text variant="caption" color="accentStrong" style={styles.bold}>
              Membre Owner Club
            </Text>
          ) : null}
          {storyEnd ? (
            <Text variant="caption" color="accentStrong" style={styles.bold} testID="pet-story-live">
              {`Story en ligne · encore ${hoursLeft(storyEnd)} h`}
            </Text>
          ) : null}
          {pet.bio ? <Text variant="body">{pet.bio}</Text> : null}
        </View>

        {/* One "À propos" entry instead of section tabs (founder, 30/11/2026): it opens everything about the animal. */}
        <Tappable
          accessibilityRole="button"
          accessibilityLabel={`À propos de ${pet.name}`}
          onPress={() => router.push({ pathname: '/pet/[id]/about', params: { id: pet.id } })}
          style={styles.aboutPill}
          testID="pet-about">
          <Icon name="info" size={16} color="primary" />
          <Text variant="label">À propos</Text>
        </Tappable>

        {picker.error ? (
          <Text variant="caption" color="danger">
            {picker.error}
          </Text>
        ) : null}
        <View style={styles.visRow}>
          <Icon name="globe" size={14} color="textMuted" />
          <Text variant="caption" color="textMuted" style={styles.flex}>
            Photos visibles par les membres de 4PetsGo qui consultent le profil de {pet.name}
          </Text>
        </View>
      </View>

      <View style={[styles.padded, styles.galleryHead]}>
        <Text variant="title" style={styles.flex}>
          Photos du profil
        </Text>
        <View style={styles.countPill} testID="profile-photo-count">
          <Text variant="caption" style={styles.bold}>{`${photos.length} / ${PROFILE_PHOTO_LIMIT}`}</Text>
        </View>
      </View>
      {full ? (
        <View style={styles.padded}>
          <Card style={styles.fullCard} testID="profile-full">
            <Icon name="info" size={20} color="primary" />
            <View style={styles.flex}>
              <Text variant="bodyStrong">Profil complet</Text>
              <Text variant="callout" color="textMuted">
                Retirez une photo (appui long) pour en ajouter une autre, ou publiez-la en story : elle sera vue 24 h.
              </Text>
            </View>
          </Card>
          <Button label="Publier une story" icon="clock" onPress={() => setAddKind('story')} testID="profile-full-story" />
        </View>
      ) : null}
      <View style={styles.galleryWrap}>
        {picker.busy ? <ActivityIndicator color={colors.primary} /> : null}
        {photos.length === 0 ? (
          <View style={styles.padded}>
            <EmptyState icon="image" title="Pas encore de photos" body="Importez plusieurs photos d’un coup ou prenez-en une maintenant." />
          </View>
        ) : (
          <GalleryGrid
            photos={photos}
            onOpen={openViewer}
            selecting={selecting}
            selectedIds={selectedIds}
            onLongPress={(pid) => {
              // Long press on a photo starts the selection (iOS Photos style).
              setSelecting(true);
              setSelectedIds((ids) => (ids.includes(pid) ? ids : [...ids, pid]));
            }}
            onToggle={(pid) => setSelectedIds((ids) => (ids.includes(pid) ? ids.filter((x) => x !== pid) : [...ids, pid]))}
          />
        )}
      </View>

      <ConfirmSheet
        visible={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title={selectedIds.length > 1 ? `Supprimer ${selectedIds.length} photos ?` : 'Supprimer cette photo ?'}
        message={`${selectedIds.length > 1 ? 'Elles seront retirées' : 'Elle sera retirée'} du profil de ${pet.name}. Cette action est définitive.`}
        confirmLabel="Supprimer"
        destructive
        onConfirm={() => {
          const del = useAppStore.getState().deletePhoto;
          selectedIds.forEach((pid) => del(pid));
          setSelectedIds([]);
          setSelecting(false);
        }}
      />

      <Sheet visible={shareOpen} onClose={() => setShareOpen(false)} title={`Partager le profil de ${pet.name}`}>
        <View style={styles.handleBox}>
          <Text variant="caption" color="textMuted">
            Nom d’utilisateur de {pet.name}
          </Text>
          <Text variant="displayS" selectable testID="pet-handle">
            {handle}
          </Text>
        </View>
        <Button label="Partager" icon="share" onPress={share} testID="share-system" />
        <Button
          label={copied ? 'Nom d’utilisateur copié' : 'Copier le nom d’utilisateur'}
          icon={copied ? 'check' : 'copy'}
          variant="secondary"
          onPress={copy}
          testID="share-copy"
        />
        <Button label="Fermer" variant="ghost" onPress={() => setShareOpen(false)} testID="share-close" />
      </Sheet>

      {/* First: a story (24 h) or a profile photo (kept, 6 at most). Then: camera or library. */}
      <ActionSheet
        visible={sheet}
        onClose={() => setSheet(false)}
        title={`Ajouter une photo de ${pet.name}`}
        actions={[
          {
            label: 'Publier une story · visible 24 h',
            icon: 'clock',
            onPress: () => setTimeout(() => setAddKind('story'), 250),
            testID: 'add-story',
          },
          ...(full
            ? []
            : [
                {
                  label: `Ajouter au profil · ${photos.length} / ${PROFILE_PHOTO_LIMIT}`,
                  icon: 'grid' as const,
                  onPress: () => setTimeout(() => setAddKind('profile'), 250),
                  testID: 'add-profile',
                },
              ]),
        ]}
      />
      <ActionSheet
        visible={!!addKind}
        onClose={() => setAddKind(undefined)}
        title={addKind === 'story' ? 'Publier une story' : 'Ajouter au profil'}
        actions={[
          {
            label: 'Prendre une photo',
            icon: 'camera',
            onPress: () => picker.fromCamera({ kind: addKind }),
            testID: 'sheet-camera',
          },
          {
            label: 'Choisir dans la photothèque',
            icon: 'image',
            onPress: () => picker.fromLibrary({ kind: addKind, max: addKind === 'profile' ? PROFILE_PHOTO_LIMIT - photos.length : 5 }),
            testID: 'sheet-library',
          },
          ...(pet.mainPhotoId
            ? [
                {
                  label: `Revenir à l’image ${breed.name}`,
                  icon: 'rotate-ccw' as const,
                  onPress: () => useAppStore.getState().setMainPhoto(pet.id, undefined),
                },
              ]
            : []),
        ]}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  selectBar: { flexDirection: 'row', gap: spacing.sm },
  bold: { fontWeight: '700' },
  galleryHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingBottom: 0 },
  countPill: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 3 },
  fullCard: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start', marginBottom: spacing.sm },
  aboutPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    alignSelf: 'flex-start',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
  },
  headerIcons: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  padded: { paddingHorizontal: layout.screenPadding, gap: spacing.lg },
  checklist: { gap: spacing.md, paddingVertical: spacing.md },
  checkHead: { gap: spacing.xxs, alignItems: 'center' },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  steps: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing.sm },
  progressTrack: {
    flex: 1,
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radius.pill,
    backgroundColor: colors.success,
  },
  step: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xxs,
    minHeight: 64,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  stepIsDone: { backgroundColor: colors.successSoft },
  checkActions: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: spacing.sm },
  stepDone: { textDecorationLine: 'line-through' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xl,
    paddingTop: spacing.sm,
  },
  stats: { flex: 1, flexDirection: 'row', justifyContent: 'space-around' },
  stat: { alignItems: 'center', gap: spacing.xxs },
  identity: { gap: spacing.xs },
  row: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  flex: { flex: 1 },
  galleryWrap: { gap: spacing.md, marginTop: spacing.md },
  handleBox: {
    gap: spacing.xxs,
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
  },
  visRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
});

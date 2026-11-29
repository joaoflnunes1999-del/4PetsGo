import { router, useLocalSearchParams } from "expo-router";
import * as Clipboard from "expo-clipboard";
import { useMemo, useState } from "react";
import { ActivityIndicator, Share, StyleSheet, View } from "react-native";

import { GalleryGrid } from "@/components/pets/GalleryGrid";
import { PetAvatar } from "@/components/pets/PetAvatar";
import { usePhotoPicker } from "@/components/pets/usePhotoPicker";
import {
  ActionSheet,
  Badge,
  Button,
  Card,
  EmptyState,
  Icon,
  InfoRow,
  Input,
  Screen,
  SegmentedTabs,
  Sheet,
  Tappable,
  Text,
} from "@/components/ui";
import type { PetProfile } from "@/domain/types";
import { petHandle } from "@/features/owners/handle";
import { formatAge, isoToFrench } from "@/features/pets/age";
import { getBreed } from "@/features/pets/breeds";
import { ENERGY } from "@/features/pets/labels";
import { useAppStore } from "@/store/useAppStore";
import { colors, layout, radius, spacing } from "@/theme";

type Tab = "about" | "personality" | "routine" | "care";
const TABS = [
  { value: "about", label: "Présentation" },
  { value: "personality", label: "Personnalité" },
  { value: "routine", label: "Routine" },
  { value: "care", label: "Soins" },
] as const;

type Step = { key: string; label: string; done: boolean; section?: Tab };

const BIO_MAX = 150;

/** What makes a profile useful to a Pet Sitter, in the order an owner usually fills it. */
function checklistSteps(pet: PetProfile, photoCount: number): Step[] {
  const p = pet.personality;
  const r = pet.routine;
  return [
    { key: "photos", label: "Ajouter des photos", done: photoCount > 0 },
    {
      key: "personality",
      label: "Décrire sa personnalité",
      done: p.traits.length > 0 || !!p.energy,
      section: "personality",
    },
    {
      key: "routine",
      label: "Noter sa routine",
      done: !!(r.feeding || r.walks || r.sleep),
      section: "routine",
    },
    {
      key: "care",
      label: "Renseigner ses soins",
      done: !!(pet.care.vetName || pet.care.medications.length),
      section: "care",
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
  return (
    <Card style={styles.checklist} testID="profile-checklist">
      <View style={styles.row}>
        <View style={styles.flex}>
          <Text variant="title">
            {justCreated
              ? `Le profil de ${pet.name} est prêt`
              : `Complétez le profil de ${pet.name}`}
          </Text>
          <Text variant="caption" color="textMuted">
            Plus il est complet, mieux son Pet Sitter s’occupera de lui.
          </Text>
        </View>
        <Text variant="bodyStrong" color="primary">
          {done}/{steps.length}
        </Text>
      </View>
      <View style={styles.progressTrack}>
        <View
          style={[
            styles.progressFill,
            { width: `${(done / steps.length) * 100}%` },
          ]}
        />
      </View>
      <View>
        {steps.map((st) => (
          <Tappable
            key={st.key}
            accessibilityRole="button"
            accessibilityState={{ checked: st.done }}
            disabled={st.done}
            onPress={() =>
              st.section
                ? router.push({
                    pathname: "/pet/[id]/edit",
                    params: { id: pet.id, section: st.section },
                  })
                : onAddPhotos()
            }
            style={styles.step}
          >
            <Icon
              name={st.done ? "check-circle" : "circle"}
              size={20}
              color={st.done ? "success" : "textSubtle"}
            />
            <Text
              variant="callout"
              color={st.done ? "textMuted" : "text"}
              style={[styles.flex, st.done ? styles.stepDone : null]}
            >
              {st.label}
            </Text>
            {st.done ? null : (
              <Icon name="chevron-right" size={18} color="textSubtle" />
            )}
          </Tappable>
        ))}
      </View>
      <View style={styles.row}>
        {justCreated ? (
          <Button
            label="Trouver un Pet Sitter"
            size="sm"
            fullWidth={false}
            onPress={() => router.replace("/search")}
            testID="created-search"
          />
        ) : null}
        <Button
          label="Plus tard"
          size="sm"
          variant="ghost"
          fullWidth={false}
          onPress={onDismiss}
        />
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

function Section({ pet, tab }: { pet: PetProfile; tab: Tab }) {
  const edit = () =>
    router.push({
      pathname: "/pet/[id]/edit",
      params: { id: pet.id, section: tab },
    });
  const p = pet.personality;
  const r = pet.routine;
  const c = pet.care;
  const content = {
    about: (
      <>
        <InfoRow
          icon="tag"
          label="Espèce"
          value={pet.species === "dog" ? "Chien" : "Chat"}
        />
        <InfoRow icon="award" label="Race" value={getBreed(pet.breedId).name} />
        <InfoRow
          icon="gift"
          label={pet.birthDate ? "Naissance" : "Âge estimé"}
          value={pet.birthDate ? isoToFrench(pet.birthDate) : formatAge(pet)}
        />
        <InfoRow
          icon="heart"
          label="Sexe"
          value={
            pet.sex ? (pet.sex === "male" ? "Mâle" : "Femelle") : undefined
          }
        />
        <InfoRow
          icon="activity"
          label="Poids"
          value={
            pet.weightKg
              ? `${String(pet.weightKg).replace(".", ",")} kg`
              : undefined
          }
        />
      </>
    ),
    personality: (
      <>
        {p.traits.length ? (
          <View style={styles.traits}>
            {p.traits.map((t) => (
              <Badge key={t} label={t} tone="accent" />
            ))}
          </View>
        ) : null}
        <InfoRow
          icon="zap"
          label="Énergie"
          value={p.energy ? ENERGY[p.energy] : undefined}
        />
        <InfoRow
          icon="mci:dog-side"
          label="Avec les animaux"
          value={p.withAnimals}
        />
        <InfoRow icon="smile" label="Avec les enfants" value={p.withChildren} />
        <InfoRow icon="users" label="Socialisation" value={p.socialization} />
        <InfoRow icon="alert-circle" label="Peurs, anxiétés" value={p.fears} />
        <InfoRow icon="volume-2" label="Commandes connues" value={p.commands} />
        <InfoRow icon="edit-3" label="À savoir" value={p.notes} />
      </>
    ),
    routine: (
      <>
        <InfoRow icon="coffee" label="Alimentation" value={r.feeding} />
        <InfoRow icon="mci:walk" label="Promenades" value={r.walks} />
        <InfoRow icon="moon" label="Sommeil" value={r.sleep} />
        <InfoRow icon="sun" label="Activités" value={r.activities} />
        <InfoRow
          icon="mci:toy-brick-outline"
          label="Jouets favoris"
          value={r.toys}
        />
        <InfoRow icon="list" label="Autres habitudes" value={r.other} />
      </>
    ),
    care: (
      <>
        <Card tone="primarySoft" style={styles.notice}>
          <Icon name="lock" size={16} color="primary" />
          <Text variant="caption" color="primary" style={styles.flex}>
            Informations sensibles : jamais publiques. Visibles uniquement par
            vous et par le Pet Sitter d’une mission confirmée, pendant la
            mission.
          </Text>
        </Card>
        <InfoRow icon="user" label="Vétérinaire" value={c.vetName} />
        <InfoRow icon="phone" label="Téléphone" value={c.vetPhone} />
        <InfoRow icon="map-pin" label="Adresse" value={c.vetAddress} />
        <InfoRow icon="cpu" label="Puce électronique" value={c.microchip} />
        <Text variant="title" style={styles.subTitle}>
          Médicaments
        </Text>
        {c.medications.length === 0 ? (
          <Text variant="callout" color="textMuted">
            Aucun traitement en cours.
          </Text>
        ) : (
          c.medications.map((m) => (
            <Card key={m.id} tone="muted" style={styles.med}>
              <Text variant="bodyStrong">{m.name}</Text>
              <Text variant="caption" color="textMuted">
                {[m.dosage, m.route, m.frequency, m.schedule]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
            </Card>
          ))
        )}
      </>
    ),
  }[tab];
  return (
    <Card style={styles.section}>
      {content}
      <Button
        label="Modifier"
        icon="edit-2"
        variant="ghost"
        size="sm"
        fullWidth={false}
        onPress={edit}
      />
    </Card>
  );
}

export default function PetProfileScreen() {
  const { id, created } = useLocalSearchParams<{
    id: string;
    created?: string;
  }>();
  const pet = useAppStore((s) => s.pets.find((p) => p.id === id));
  const allPhotos = useAppStore((s) => s.photos);
  const photos = useMemo(
    () =>
      allPhotos
        .filter((p) => p.petId === id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [allPhotos, id],
  );
  const [tab, setTab] = useState<Tab>("about");
  const [profileSheet, setProfileSheet] = useState(false);
  const [bioOpen, setBioOpen] = useState(false);
  const [bioDraft, setBioDraft] = useState("");
  const [shareOpen, setShareOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const owner = useAppStore((s) => s.owner);
  const [sheet, setSheet] = useState(false);
  const [showCreated, setShowCreated] = useState(created === "1");
  const [checklistHidden, setChecklistHidden] = useState(false);
  const picker = usePhotoPicker(id);

  if (!pet) {
    return (
      <Screen back>
        <EmptyState
          icon="search"
          title="Profil introuvable"
          body="Cet animal a peut-être été supprimé."
        >
          <Button
            label="Retour à mes animaux"
            onPress={() => router.replace("/pets")}
          />
        </EmptyState>
      </Screen>
    );
  }

  const age = formatAge(pet);
  const showChecklist =
    !checklistHidden &&
    (showCreated || checklistSteps(pet, photos.length).some((st) => !st.done));
  const breed = getBreed(pet.breedId);
  const handle = petHandle(pet.name, owner?.handle ?? "membre");
  const openBio = () => {
    setBioDraft(pet.bio ?? "");
    setBioOpen(true);
  };
  const setProfileFrom = async (source: "camera" | "library") => {
    const ids =
      source === "camera"
        ? await picker.fromCamera({ single: true })
        : await picker.fromLibrary({ single: true });
    if (ids[0]) useAppStore.getState().setMainPhoto(pet.id, ids[0]);
  };
  const copy = async () => {
    await Clipboard.setStringAsync(handle);
    setCopied(true);
  };
  const share = async () => {
    try {
      await Share.share({
        message: `Découvrez ${pet.name} sur 4PetsGo : ${handle}`,
      });
    } catch {
      await copy(); // no system share sheet (e.g. some browsers): the handle is copied instead
    }
  };
  const openViewer = (index: number) =>
    router.push({
      pathname: "/pet/[id]/photo",
      params: { id: pet.id, index: String(index) },
    });

  return (
    <Screen
      back
      title={pet.name}
      padded={false}
      headerRight={
        <Tappable
          accessibilityRole="button"
          accessibilityLabel="Modifier le profil"
          hitSlop={layout.hitSlop}
          onPress={() =>
            router.push({
              pathname: "/pet/[id]/edit",
              params: { id: pet.id, section: "about" },
            })
          }
        >
          <Icon name="edit-2" size={20} />
        </Tappable>
      }
    >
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
          <Tappable
            accessibilityRole="button"
            accessibilityLabel="Changer la photo de profil"
            onPress={() => setProfileSheet(true)}
          >
            <PetAvatar pet={pet} size={92} />
            <View style={styles.avatarBadge}>
              <Icon name="camera" size={13} color="textInverse" />
            </View>
          </Tappable>
          <View style={styles.stats}>
            <Stat
              value={String(photos.length)}
              label={photos.length > 1 ? "photos" : "photo"}
            />
            <Stat value={age ?? "—"} label="âge" />
            <Stat
              value={
                pet.weightKg
                  ? `${String(pet.weightKg).replace(".", ",")} kg`
                  : "—"
              }
              label="poids"
            />
          </View>
        </View>
        <View style={styles.identity}>
          <Text variant="displayM">{pet.name}</Text>
          <Text variant="callout" color="textMuted">
            {breed.name}
            {pet.sex ? ` · ${pet.sex === "male" ? "Mâle" : "Femelle"}` : ""}
          </Text>
          {/* Profile photo and optional short description, right under the breed. */}
          <View style={styles.links}>
            <Tappable
              accessibilityRole="button"
              onPress={() => setProfileSheet(true)}
              style={styles.link}
              testID="profile-photo"
            >
              <Icon name="camera" size={16} color="primary" />
              <Text variant="callout" color="primary">
                {pet.mainPhotoId
                  ? "Changer la photo de profil"
                  : "Ajouter une photo de profil"}
              </Text>
            </Tappable>
            {pet.bio ? null : (
              <Tappable
                accessibilityRole="button"
                onPress={openBio}
                style={styles.link}
                testID="add-bio"
              >
                <Icon name="edit-3" size={16} color="primary" />
                <Text variant="callout" color="primary">
                  Ajouter une description
                </Text>
              </Tappable>
            )}
          </View>
          {pet.bio ? (
            <Tappable
              accessibilityRole="button"
              accessibilityHint="Modifier la description"
              onPress={openBio}
              testID="pet-bio"
            >
              <Text variant="body">{pet.bio}</Text>
            </Tappable>
          ) : null}
        </View>

        <SegmentedTabs
          options={TABS}
          value={tab}
          onChange={setTab}
          variant="pills"
        />
        <Section pet={pet} tab={tab} />

        <Button
          label="Ajouter des photos"
          icon="plus"
          variant="secondary"
          onPress={() => setSheet(true)}
          loading={picker.busy}
          testID="add-photos"
        />
        {picker.error ? (
          <Text variant="caption" color="danger">
            {picker.error}
          </Text>
        ) : null}
        <View style={styles.visRow}>
          <Icon name="globe" size={14} color="textMuted" />
          <Text variant="caption" color="textMuted" style={styles.flex}>
            Photos visibles par les membres de 4PetsGo qui consultent le profil
            de {pet.name}
          </Text>
        </View>
      </View>

      <View style={styles.galleryWrap}>
        {picker.busy ? <ActivityIndicator color={colors.primary} /> : null}
        {photos.length === 0 ? (
          <View style={styles.padded}>
            <EmptyState
              icon="image"
              title="Pas encore de photos"
              body="Importez plusieurs photos d’un coup ou prenez-en une maintenant."
            />
          </View>
        ) : (
          <GalleryGrid photos={photos} onOpen={openViewer} />
        )}
      </View>

      <View style={[styles.padded, styles.shareWrap]}>
        <Button
          label="Partager le profil"
          icon="share"
          variant="secondary"
          onPress={() => {
            setCopied(false);
            setShareOpen(true);
          }}
          testID="share-profile"
        />
      </View>

      <ActionSheet
        visible={profileSheet}
        onClose={() => setProfileSheet(false)}
        title="Photo de profil"
        actions={[
          {
            label: "Prendre une photo",
            icon: "camera",
            onPress: () => setProfileFrom("camera"),
            testID: "profile-camera",
          },
          {
            label: "Choisir dans la photothèque",
            icon: "image",
            onPress: () => setProfileFrom("library"),
            testID: "profile-library",
          },
          ...(pet.mainPhotoId
            ? [
                {
                  label: `Revenir à l’image ${breed.name}`,
                  icon: "rotate-ccw" as const,
                  onPress: () =>
                    useAppStore.getState().setMainPhoto(pet.id, undefined),
                },
              ]
            : []),
        ]}
      />

      <Sheet
        visible={bioOpen}
        onClose={() => setBioOpen(false)}
        title="Description"
      >
        <Input
          value={bioDraft}
          onChangeText={setBioDraft}
          placeholder={`Quelques mots sur ${pet.name}`}
          multiline
          maxLength={BIO_MAX}
          helper={`${bioDraft.length}/${BIO_MAX} caractères · facultatif`}
          testID="bio-input"
        />
        <Button
          label="Enregistrer"
          onPress={() => {
            useAppStore
              .getState()
              .updatePet(pet.id, { bio: bioDraft.trim() || undefined });
            setBioOpen(false);
          }}
          testID="bio-save"
        />
      </Sheet>

      <Sheet
        visible={shareOpen}
        onClose={() => setShareOpen(false)}
        title={`Partager le profil de ${pet.name}`}
      >
        <View style={styles.handleBox}>
          <Text variant="caption" color="textMuted">
            Identifiant de {pet.name}
          </Text>
          <Text variant="displayS" selectable testID="pet-handle">
            {handle}
          </Text>
        </View>
        <Button
          label="Partager"
          icon="share"
          onPress={share}
          testID="share-system"
        />
        <Button
          label={copied ? "Identifiant copié" : "Copier l’identifiant"}
          icon={copied ? "check" : "copy"}
          variant="secondary"
          onPress={copy}
          testID="share-copy"
        />
        <Button
          label="Fermer"
          variant="ghost"
          onPress={() => setShareOpen(false)}
          testID="share-close"
        />
      </Sheet>

      <ActionSheet
        visible={sheet}
        onClose={() => setSheet(false)}
        title="Ajouter des photos"
        actions={[
          {
            label: "Prendre une photo",
            icon: "camera",
            onPress: picker.fromCamera,
            testID: "sheet-camera",
          },
          {
            label: "Choisir dans la photothèque",
            icon: "image",
            onPress: picker.fromLibrary,
            testID: "sheet-library",
          },
          ...(pet.mainPhotoId
            ? [
                {
                  label: `Revenir à l’image ${breed.name}`,
                  icon: "rotate-ccw" as const,
                  onPress: () =>
                    useAppStore.getState().setMainPhoto(pet.id, undefined),
                },
              ]
            : []),
        ]}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  padded: { paddingHorizontal: layout.screenPadding, gap: spacing.lg },
  checklist: { gap: spacing.md },
  progressTrack: {
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: radius.pill,
    backgroundColor: colors.success,
  },
  step: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  stepDone: { textDecorationLine: "line-through" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xl,
    paddingTop: spacing.sm,
  },
  avatarBadge: {
    position: "absolute",
    right: 0,
    bottom: 2,
    width: 28,
    height: 28,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
  },
  stats: { flex: 1, flexDirection: "row", justifyContent: "space-around" },
  stat: { alignItems: "center", gap: spacing.xxs },
  identity: { gap: spacing.xs },
  row: { flexDirection: "row", gap: spacing.sm, alignItems: "center" },
  flex: { flex: 1 },
  galleryWrap: { gap: spacing.md, marginTop: spacing.md },
  links: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: spacing.lg,
    rowGap: spacing.xs,
  },
  link: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingVertical: spacing.xs,
  },
  shareWrap: { marginTop: spacing.xl },
  handleBox: {
    gap: spacing.xxs,
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    alignItems: "center",
  },
  visRow: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  section: { gap: spacing.sm },
  traits: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
    marginBottom: spacing.xs,
  },
  notice: {
    flexDirection: "row",
    gap: spacing.sm,
    alignItems: "flex-start",
    padding: spacing.md,
  },
  subTitle: { marginTop: spacing.sm },
  med: { gap: spacing.xxs, padding: spacing.md },
});

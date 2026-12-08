import { SitterLevelCard } from "@/components/levels/SitterLevelCard";
import { isProActive } from "@/features/pro/pro";
import { ExtrasCard } from "@/components/showcase/ExtrasCard";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { OwnerAvatar } from "@/components/owners/OwnerAvatar";
import {
  AddressPicker,
  type PickedPlace,
} from "@/components/onboarding/AddressPicker";
import { SitterAvatar } from "@/components/sitters/SitterAvatar";
import { countryName } from "@/features/locale/countries";
import { currentLanguage, tr } from "@/i18n";
import { getCity, sitterPlaceName } from "@/features/sitters/cities";
import {
  ActionSheet,
  Button,
  EmptyState,
  Input,
  Screen,
  Tappable,
  Text,
} from "@/components/ui";
import { SITTER_BIO_MAX, useAppStore } from "@/store/useAppStore";
import { spacing } from "@/theme";

/**
 * Profile editing (pencil on the Profil tab), Owner and Pet Sitter alike: profile photo and first name, plus the
 * presentation for a Pet Sitter. The username is fixed to the account (founder's decision, 03/12/2026).
 */
export default function EditProfile() {
  const role = useAppStore((s) => s.role);
  const owner = useAppStore((s) => s.owner);
  const sitter = useAppStore((s) => s.mySitter);
  const me = role === "sitter" ? sitter : owner;
  const [firstName, setFirstName] = useState(me?.firstName ?? "");
  const [photoUri, setPhotoUri] = useState(me?.photoUri);
  const [bio, setBio] = useState(sitter?.bio ?? "");
  const [place, setPlace] = useState<PickedPlace>();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  if (!me) {
    return (
      <Screen back>
        <EmptyState
          icon="user-x"
          title="Profil introuvable"
          body="Créez d’abord votre profil."
        />
      </Screen>
    );
  }

  const pick = async (source: "library" | "camera") => {
    setPickerOpen(false);
    setError(undefined);
    const perm =
      source === "camera"
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setError(
        source === "camera"
          ? "Autorisez l’accès à l’appareil photo dans les Réglages."
          : "Autorisez l’accès à vos photos dans les Réglages.",
      );
      return;
    }
    const opts = {
      mediaTypes: ["images"] as ImagePicker.MediaType[],
      quality: 0.7,
      allowsEditing: true,
      aspect: [1, 1] as [number, number],
    };
    const res =
      source === "camera"
        ? await ImagePicker.launchCameraAsync(opts)
        : await ImagePicker.launchImageLibraryAsync(opts);
    if (!res.canceled && res.assets?.length) setPhotoUri(res.assets[0].uri);
  };

  const name = firstName.trim();
  // A Pet Sitter moves within their country: their rates and payout account are in its currency (€ or CHF).
  const homeCountry = sitter ? getCity(sitter.cityId).country : undefined;
  const otherCountry =
    !!place &&
    !!homeCountry &&
    (place.address?.country ?? getCity(place.cityId).country) !== homeCountry;
  const save = async () => {
    setSaving(true);
    if (role === "sitter")
      await useAppStore.getState().updateSitterProfile({
        firstName: name,
        photoUri,
        bio,
        area:
          place && !otherCountry
            ? {
                cityId: place.cityId,
                town: place.address?.city,
                location: place.location,
              }
            : undefined,
      });
    else
      await useAppStore.getState().updateOwner({ firstName: name, photoUri });
    setSaving(false);
    router.back();
  };

  return (
    <Screen
      back
      title="Modifier le profil"
      footer={
        <Button
          label="Enregistrer"
          onPress={save}
          disabled={!name || saving || otherCountry}
          loading={saving}
          testID="owner-edit-save"
        />
      }
    >
      <View style={styles.photo}>
        <Tappable
          accessibilityRole="button"
          accessibilityLabel="Changer la photo de profil"
          onPress={() => setPickerOpen(true)}
          testID="owner-edit-photo"
        >
          {role === "sitter" && sitter ? (
            <SitterAvatar
              sitter={{
                ...sitter,
                firstName: name || sitter.firstName,
                photoUri,
              }}
              size={112}
            />
          ) : owner ? (
            <OwnerAvatar
              owner={{ ...owner, firstName: name || owner.firstName, photoUri }}
              size={112}
            />
          ) : null}
        </Tappable>
        <Button
          label={
            photoUri
              ? "Changer la photo de profil"
              : "Ajouter une photo de profil"
          }
          variant="ghost"
          size="sm"
          fullWidth={false}
          onPress={() => setPickerOpen(true)}
          style={styles.center}
        />
        {error ? (
          <Text variant="caption" color="danger" align="center">
            {error}
          </Text>
        ) : null}
      </View>
      {/* The Pet Sitter's level, moved here from the Profile (founder's request, 08/12/2026). */}
      {role === "sitter" && sitter ? (
        <SitterLevelCard pawPoints={sitter.pawPoints} />
      ) : null}
      <Input
        label="Prénom"
        value={firstName}
        onChangeText={setFirstName}
        maxLength={40}
        autoComplete="given-name"
        testID="owner-edit-firstname"
      />
      <Text variant="caption" color="textMuted">
        Votre nom d’utilisateur, {me.handle}, est unique et ne change pas.
      </Text>
      {role === "sitter" ? (
        <Input
          label="Présentation"
          value={bio}
          onChangeText={setBio}
          multiline
          maxLength={SITTER_BIO_MAX}
          placeholder="Votre expérience, votre logement, ce que vous aimez faire avec les animaux…"
          testID="sitter-edit-bio"
        />
      ) : null}
      {/* « Mes extras » (Pro), after the presentation (founder's request, 08/12/2026). */}
      {role === "sitter" && sitter && isProActive(sitter.proUntil) ? (
        <ExtrasCard />
      ) : null}
      {role === "sitter" && sitter ? (
        <View style={styles.area} testID="sitter-edit-area">
          <Text variant="label" color="textMuted">
            Ma zone
          </Text>
          <Text variant="callout" testID="sitter-edit-city">
            {`Actuellement : ${place && !otherCountry ? sitterPlaceName({ cityId: place.cityId, town: place.address?.city }) : sitterPlaceName(sitter)}`}
          </Text>
          <Text variant="caption" color="textMuted">
            Les propriétaires vous trouvent autour de cette position. Seule une
            position approximative (environ 1 km) est visible, jamais votre
            adresse.
          </Text>
          <AddressPicker value={place} onChange={setPlace} />
          {otherCountry ? (
            <Text variant="caption" color="danger" testID="sitter-edit-country">
              {homeCountry === "CH"
                ? "Cette adresse n’est pas en Suisse ou au Liechtenstein : vos tarifs et vos paiements sont en CHF. Choisissez une adresse dans votre pays."
                : homeCountry === "FR"
                  ? "Cette adresse n’est pas en France : vos tarifs et vos paiements sont en €. Choisissez une adresse dans votre pays."
                  : `Cette adresse n’est pas dans votre pays (${tr(countryName(homeCountry!), currentLanguage())}) : vos tarifs y sont fixés. Choisissez une adresse dans votre pays.`}
            </Text>
          ) : null}
        </View>
      ) : null}
      <ActionSheet
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Photo de profil"
        actions={[
          {
            label: "Prendre une photo",
            icon: "camera",
            onPress: () => pick("camera"),
          },
          {
            label: "Choisir dans la photothèque",
            icon: "image",
            onPress: () => pick("library"),
            testID: "owner-edit-library",
          },
        ]}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  photo: { alignItems: "center", gap: spacing.sm, paddingTop: spacing.md },
  center: { alignSelf: "center" },
  area: { gap: spacing.sm },
});

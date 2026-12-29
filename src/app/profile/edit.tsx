import { SitterLevelCard } from '@/components/levels/SitterLevelCard';
import { isProActive } from '@/features/pro/pro';
import { ExtrasCard } from '@/components/showcase/ExtrasCard';
import { StatusCard } from '@/components/business/StatusCard';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';

import { OwnerAvatar } from '@/components/owners/OwnerAvatar';
import { AddressNotice } from '@/components/address/AddressNotice';
import { AddressPicker, type PickedPlace } from '@/components/onboarding/AddressPicker';
import { ADDRESS_INCOMPLETE, addressFromPlace, addressLine } from '@/features/address/memberAddress';
import { SitterAvatar } from '@/components/sitters/SitterAvatar';
import { countryName } from '@/features/locale/countries';
import { currentLanguage, tr } from '@/i18n';
import { getCity, sitterPlaceName } from '@/features/sitters/cities';
import { ActionSheet, Button, Card, Chip, EmptyState, Icon, Input, Screen, Tappable, Text, type IconName } from '@/components/ui';
import type { ServiceType, Species } from '@/domain/types';
import { SPECIES, SPECIES_INFO } from '@/features/pets/species';
import { SERVICE_LABELS, currencyFor, parseMoneyInput } from '@/features/pricing/pricing';
import { SERVICE_ORDER, editedServices, servicesError } from '@/features/sitters/editServices';
import { SITTER_BIO_MAX, useAppStore } from '@/store/useAppStore';
import { colors, radius, spacing, themedStyles } from '@/theme';

const SERVICE_ICONS: Record<ServiceType, IconName> = { boarding: 'home', homeVisits: 'key', dogWalking: 'mci:walk' };
const SERVICE_HINTS: Record<ServiceType, string> = {
  boarding: 'Les animaux séjournent chez vous',
  homeVisits: 'Vous passez chez le propriétaire',
  dogWalking: 'Balades et activités en extérieur',
};

/**
 * Profile editing (pencil on the Profil tab), Owner and Pet Sitter alike: profile photo and first name, plus the
 * presentation for a Pet Sitter, and the private address of both (09/12/2026). The username is fixed to the account
 * (founder's decision, 03/12/2026).
 */
export default function EditProfile() {
  const role = useAppStore((s) => s.role);
  const owner = useAppStore((s) => s.owner);
  const sitter = useAppStore((s) => s.mySitter);
  const me = role === 'sitter' ? sitter : owner;
  const myAddress = useAppStore((s) => s.myAddress);
  const [firstName, setFirstName] = useState(me?.firstName ?? '');
  const [photoUri, setPhotoUri] = useState(me?.photoUri);
  const [bio, setBio] = useState(sitter?.bio ?? '');
  const [place, setPlace] = useState<PickedPlace>();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);
  // Services (Pet Sitter): stop or start home visits or walks (founder's request, 10/12/2026).
  const [services, setServices] = useState<ServiceType[]>(sitter?.services.map((s) => s.type) ?? []);
  const [animals, setAnimals] = useState<Species[]>(sitter?.acceptedSpecies ?? []);
  const oldWalk = sitter?.services.find((s) => s.type === 'dogWalking')?.walkPrice;
  const [walkPrice, setWalkPrice] = useState(oldWalk ? String(oldWalk / 100).replace('.', ',') : '');
  const walkCents = parseMoneyInput(walkPrice);
  const svcError = role === 'sitter' ? servicesError(services, walkCents) : undefined;

  if (!me) {
    return (
      <Screen back>
        <EmptyState icon="user-x" title="Profil introuvable" body="Créez d’abord votre profil." />
      </Screen>
    );
  }

  const pick = async (source: 'library' | 'camera') => {
    setPickerOpen(false);
    setError(undefined);
    const perm = source === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setError(source === 'camera' ? 'Autorisez l’accès à l’appareil photo dans les Réglages.' : 'Autorisez l’accès à vos photos dans les Réglages.');
      return;
    }
    const opts = { mediaTypes: ['images'] as ImagePicker.MediaType[], quality: 0.7, allowsEditing: true, aspect: [1, 1] as [number, number] };
    const res = source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (!res.canceled && res.assets?.length) setPhotoUri(res.assets[0].uri);
  };

  const name = firstName.trim();
  // A Pet Sitter moves within their country: their rates and payout account are in its currency (€ or CHF).
  const homeCountry = sitter ? getCity(sitter.cityId).country : undefined;
  const otherCountry = !!place && !!homeCountry && (place.address?.country ?? getCity(place.cityId).country) !== homeCountry;
  const picked = addressFromPlace(place);
  const incomplete = !!place && !picked;
  const save = async () => {
    setSaving(true);
    if (picked && !otherCountry) useAppStore.getState().setMyAddress(picked);
    if (role === 'sitter')
      await useAppStore.getState().updateSitterProfile({
        firstName: name,
        photoUri,
        bio,
        area: place && !otherCountry ? { cityId: place.cityId, town: place.address?.city, location: place.location } : undefined,
        services: sitter ? editedServices(sitter.services, services, walkCents) : undefined,
        acceptedSpecies: animals,
      });
    else await useAppStore.getState().updateOwner({ firstName: name, photoUri });
    setSaving(false);
    router.back();
  };

  return (
    <Screen
      back
      title="Modifier le profil"
      footer={<Button label="Enregistrer" onPress={save} disabled={!name || saving || otherCountry || incomplete || !!svcError || (role === 'sitter' && !animals.length)} loading={saving} testID="owner-edit-save" />}>
      <View style={styles.photo}>
        <Tappable accessibilityRole="button" accessibilityLabel="Changer la photo de profil" onPress={() => setPickerOpen(true)} testID="owner-edit-photo">
          {role === 'sitter' && sitter ? (
            <SitterAvatar sitter={{ ...sitter, firstName: name || sitter.firstName, photoUri }} size={112} />
          ) : owner ? (
            <OwnerAvatar owner={{ ...owner, firstName: name || owner.firstName, photoUri }} size={112} />
          ) : null}
        </Tappable>
        <Button
          label={photoUri ? 'Changer la photo de profil' : 'Ajouter une photo de profil'}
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
      {role === 'sitter' && sitter ? <SitterLevelCard pawPoints={sitter.pawPoints} /> : null}
      <Input label="Prénom" value={firstName} onChangeText={setFirstName} maxLength={40} autoComplete="given-name" testID="owner-edit-firstname" />
      <Text variant="caption" color="textMuted">
        Votre nom d’utilisateur, {me.handle}, est unique et ne change pas.
      </Text>
      {/* One address for both roles (09/12/2026): private, given to the other party once a mission is confirmed; for a
          Pet Sitter it also sets their zone, of which only a position rounded to about 1 km is visible. */}
      <View style={styles.area} testID="edit-address">
        <Text variant="label" color="textMuted">
          Mon adresse
        </Text>
        <Text variant="callout" raw={!!myAddress} testID="edit-address-current">
          {myAddress ? addressLine(myAddress) : 'Aucune adresse enregistrée'}
        </Text>
        {role === 'sitter' && sitter ? (
          <>
            <Text variant="caption" color="textMuted" testID="sitter-edit-city">
              {`Ma zone : ${place && !otherCountry ? sitterPlaceName({ cityId: place.cityId, town: place.address?.city }) : sitterPlaceName(sitter)}`}
            </Text>
            <Text variant="caption" color="textMuted">
              Les propriétaires vous trouvent autour de cette adresse. Seule une position approximative (environ 1 km) est visible.
            </Text>
          </>
        ) : null}
        <AddressNotice role={role === 'sitter' ? 'sitter' : 'owner'} testID="edit-address-notice" />
        <AddressPicker value={place} onChange={setPlace} />
        {incomplete ? (
          <Text variant="caption" color="danger" testID="edit-address-incomplete">
            {ADDRESS_INCOMPLETE}
          </Text>
        ) : null}
        {otherCountry ? (
          <Text variant="caption" color="danger" testID="sitter-edit-country">
            {homeCountry === 'CH'
              ? 'Cette adresse n’est pas en Suisse ou au Liechtenstein : vos tarifs et vos paiements sont en CHF. Choisissez une adresse dans votre pays.'
              : homeCountry === 'FR'
                ? 'Cette adresse n’est pas en France : vos tarifs et vos paiements sont en €. Choisissez une adresse dans votre pays.'
                : `Cette adresse n’est pas dans votre pays (${tr(countryName(homeCountry!), currentLanguage())}) : vos tarifs y sont fixés. Choisissez une adresse dans votre pays.`}
          </Text>
        ) : null}
      </View>
      {role === 'sitter' ? (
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
      {role === 'sitter' && sitter ? (
        <Card style={styles.area} testID="edit-services">
          <Text variant="title">Mes services</Text>
          {/* One row per service: icon, name, what it means for the Pet Sitter, and a switch (founder's request, 10/12/2026). */}
          {SERVICE_ORDER.map((s, i) => {
            const on = services.includes(s);
            const flip = () => setServices(on ? services.filter((x) => x !== s) : [...services, s]);
            return (
              <View key={s} style={[styles.svcBlock, i > 0 ? styles.svcDivider : null]}>
                <Tappable accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel={SERVICE_LABELS[s]} onPress={flip} style={styles.svcRow} testID={`edit-svc-${s}`}>
                  <View style={[styles.svcIcon, on ? styles.svcIconOn : null]}>
                    <Icon name={SERVICE_ICONS[s]} size={20} color={on ? 'primary' : 'textSubtle'} />
                  </View>
                  <View style={styles.flex}>
                    <Text variant="bodyStrong" color={on ? 'text' : 'textMuted'}>
                      {SERVICE_LABELS[s]}
                    </Text>
                    <Text variant="caption" color="textMuted">
                      {SERVICE_HINTS[s]}
                    </Text>
                  </View>
                  {/* The whole row flips the service; the switch only shows its state (one toggle per tap). */}
                  <View pointerEvents="none">
                    <Switch value={on} thumbColor={colors.surface} trackColor={{ true: colors.primary, false: colors.border }} />
                  </View>
                </Tappable>
                {s === 'dogWalking' && on ? (
                  <Input
                    label="Prix d’une promenade"
                    required
                    value={walkPrice}
                    onChangeText={setWalkPrice}
                    keyboardType="decimal-pad"
                    suffix={currencyFor(getCity(sitter.cityId).country) === 'EUR' ? '€' : 'CHF'}
                    error={walkPrice && !(Number.isFinite(walkCents) && walkCents > 0) ? 'Montant invalide' : undefined}
                    testID="edit-walk-price"
                  />
                ) : null}
              </View>
            );
          })}
          <Text variant="caption" color={svcError ? 'danger' : 'textMuted'} testID="edit-services-hint">
            {svcError ?? 'Les propriétaires ne vous trouvent que pour les services activés. Les demandes et missions déjà en cours ne changent pas.'}
          </Text>
        </Card>
      ) : null}
      {role === 'sitter' && sitter ? (
        <Card style={styles.area} testID="edit-animals">
          <Text variant="title">Animaux acceptés</Text>
          <View style={styles.chips}>
            {SPECIES.map((sp) => (
              <Chip
                key={sp}
                label={SPECIES_INFO[sp].plural}
                icon={SPECIES_INFO[sp].icon}
                selected={animals.includes(sp)}
                onPress={() => setAnimals(animals.includes(sp) ? animals.filter((x) => x !== sp) : [...animals, sp])}
                testID={`edit-species-${sp}`}
              />
            ))}
          </View>
          <Text variant="caption" color={animals.length ? 'textMuted' : 'danger'}>
            {animals.length ? 'Les propriétaires ne vous trouvent que pour les animaux cochés.' : 'Choisissez au moins un animal.'}
          </Text>
        </Card>
      ) : null}
      {role === 'sitter' && sitter ? <StatusCard /> : null}
      {/* « Mes extras » (Pro), after the presentation (founder's request, 08/12/2026). */}
      {role === 'sitter' && sitter && isProActive(sitter.proUntil) ? <ExtrasCard /> : null}
      <ActionSheet
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Photo de profil"
        actions={[
          { label: 'Prendre une photo', icon: 'camera', onPress: () => pick('camera') },
          { label: 'Choisir dans la photothèque', icon: 'image', onPress: () => pick('library'), testID: 'owner-edit-library' },
        ]}
      />
    </Screen>
  );
}

const styles = themedStyles(() => ({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  photo: { alignItems: 'center', gap: spacing.sm, paddingTop: spacing.md },
  center: { alignSelf: 'center' },
  area: { gap: spacing.sm },
  flex: { flex: 1 },
  svcBlock: { gap: spacing.sm, paddingVertical: spacing.sm },
  svcDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  svcRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 44 },
  svcIcon: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceMuted },
  svcIconOn: { backgroundColor: colors.brandSurface },
}));

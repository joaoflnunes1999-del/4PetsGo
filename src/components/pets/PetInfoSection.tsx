import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Badge, Button, Card, Icon, InfoRow, Text } from '@/components/ui';
import type { PetProfile } from '@/domain/types';
import { formatAge, isoToFrench } from '@/features/pets/age';
import { getBreed } from '@/features/pets/breeds';
import { ENERGY } from '@/features/pets/labels';
import { doseText, routeText } from '@/features/care/careSheet';
import { CareStatusCard } from '@/components/care/CareStatusCard';
import { spacing } from '@/theme';
import { SPECIES_INFO } from '@/features/pets/species';

export type PetSection = 'about' | 'personality' | 'routine' | 'care';

export const PET_SECTIONS: { value: PetSection; label: string }[] = [
  { value: 'about', label: 'Présentation' },
  { value: 'personality', label: 'Personnalité' },
  { value: 'routine', label: 'Routine' },
  { value: 'care', label: 'Soins' },
];

/** One block of a pet's information (read-only), with a shortcut to edit it. */
export function PetInfoSection({ pet, tab }: { pet: PetProfile; tab: PetSection }) {
  const edit = () =>
    router.push({
      pathname: '/pet/[id]/edit',
      params: { id: pet.id, section: tab },
    });
  const p = pet.personality;
  const r = pet.routine;
  const c = pet.care;
  const content = {
    about: (
      <>
        <InfoRow icon="tag" label="Espèce" value={SPECIES_INFO[pet.species].name} />
        <InfoRow icon="award" label="Race" value={getBreed(pet.breedId).name} />
        <InfoRow
          icon="gift"
          label={pet.birthDate ? 'Naissance' : 'Âge estimé'}
          value={pet.birthDate ? isoToFrench(pet.birthDate) : formatAge(pet)}
        />
        <InfoRow icon="heart" label="Sexe" value={pet.sex ? (pet.sex === 'male' ? 'Mâle' : 'Femelle') : undefined} />
        <InfoRow icon="activity" label="Poids" value={pet.weightKg ? `${String(pet.weightKg).replace('.', ',')} kg` : undefined} />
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
        <InfoRow icon="zap" label="Énergie" value={p.energy ? ENERGY[p.energy] : undefined} />
        <InfoRow icon="mci:dog-side" label="Avec les animaux" value={p.withAnimals} />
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
        <InfoRow icon="mci:toy-brick-outline" label="Jouets favoris" value={r.toys} />
        <InfoRow icon="list" label="Autres habitudes" value={r.other} />
      </>
    ),
    care: (
      <>
        <Card tone="primarySoft" style={styles.notice}>
          <Icon name="lock" size={16} color="primary" />
          <Text variant="caption" color="primary" style={styles.flex}>
            Informations sensibles : jamais publiques. Visibles uniquement par vous et par le Pet Sitter d’une mission confirmée, pendant la
            mission.
          </Text>
        </Card>
        <InfoRow icon="user" label="Vétérinaire" value={c.vetName} />
        <InfoRow icon="phone" label="Téléphone" value={c.vetPhone} />
        <InfoRow icon="map-pin" label="Adresse" value={c.vetAddress} />
        <InfoRow icon="cpu" label="Puce électronique" value={c.microchip} />
        <CareStatusCard pet={pet} />
        <Text variant="title" style={styles.subTitle}>
          Médicaments
        </Text>
        {c.medications.length === 0 ? (
          <Text variant="callout" color="textMuted">
            Aucun médicament.
          </Text>
        ) : (
          c.medications.map((m) => (
            <Card key={m.id} tone="muted" style={styles.med}>
              <Text variant="bodyStrong" raw>
                {m.name}
              </Text>
              <Text variant="callout">{`${doseText(m)} · ${routeText(m.route)}`}</Text>
              <Text variant="caption" color="textMuted" raw>
                {m.schedule}
              </Text>
            </Card>
          ))
        )}
        <InfoRow icon="alert-triangle" label="Allergies" value={c.allergies || 'Aucune'} />
        <InfoRow icon="heart" label="Soins particuliers" value={c.specialCare || (c.healthConditions ? undefined : 'Aucun')} />
        <InfoRow icon="activity" label="Maladies ou problèmes de santé" value={c.healthConditions} />
        <InfoRow icon="file-text" label="Ordonnance du vétérinaire" value={c.files?.length ? c.files.map((f) => f.name).join(', ') : undefined} />
      </>
    ),
  }[tab];
  return (
    <Card style={styles.section}>
      {content}
      <Button label="Modifier" icon="edit-2" variant="ghost" size="sm" fullWidth={false} onPress={edit} />
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  section: { gap: spacing.sm },
  traits: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginBottom: spacing.xs,
  },
  notice: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'flex-start',
    padding: spacing.md,
  },
  subTitle: { marginTop: spacing.sm },
  med: { gap: spacing.xxs, padding: spacing.md },
});

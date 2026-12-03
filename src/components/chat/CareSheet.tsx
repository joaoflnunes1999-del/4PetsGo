import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Icon, InfoRow, Sheet, Text, Skeleton, SkeletonLines } from '@/components/ui';
import type { BookingRequest, PetProfile } from '@/domain/types';
import { fetchMissionCare } from '@/lib/remote';
import { useAppStore } from '@/store/useAppStore';
import { spacing } from '@/theme';

type Item = { petId: string; name: string; care: PetProfile['care'] };

/**
 * The care sheet of the mission's pets for the Pet Sitter (founder's request, 02/12/2026): vet, microchip,
 * allergies, health conditions, special care and usual medication. From the server during a confirmed mission
 * (the database refuses it otherwise); the demo reads the pets of this device.
 */
export function CareSheet({ visible, onClose, request }: { visible: boolean; onClose: () => void; request: BookingRequest }) {
  const localPets = useAppStore((s) => s.pets);
  const [items, setItems] = useState<Item[]>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!visible) return;
    let live = true;
    const local = localPets.filter((p) => request.petIds.includes(p.id));
    const load = request.remote
      ? fetchMissionCare(request.petSummaries?.map((p) => p.id) ?? request.petIds)
      : Promise.resolve(local.map((p) => ({ petId: p.id, name: p.name, care: p.care })));
    load
      .then((r) => live && setItems(r))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [visible, request, localPets]);

  return (
    <Sheet visible={visible} onClose={onClose} title="Fiche de soins">
      <View style={styles.notice}>
        <Icon name="lock" size={14} color="textMuted" />
        <Text variant="caption" color="textMuted" style={styles.flex}>
          Informations confidentielles, visibles seulement pendant la mission.
        </Text>
      </View>
      {failed ? (
        <Text variant="callout" color="danger">
          La fiche de soins n’a pas pu être chargée. Réessayez dans un instant.
        </Text>
      ) : !items ? (
        <Card tone="muted" style={styles.card}>
          <Skeleton width="40%" height={20} />
          <SkeletonLines lines={4} testID="care-loading" />
        </Card>
      ) : (
        items.map((it) => (
          <Card key={it.petId} tone="muted" style={styles.card} testID={`care-${it.petId}`}>
            <Text variant="title" raw>
              {it.name}
            </Text>
            <InfoRow icon="alert-triangle" label="Allergies connues" value={it.care.allergies || 'Aucune indiquée'} />
            <InfoRow icon="activity" label="Maladies ou problèmes de santé" value={it.care.healthConditions || 'Aucun indiqué'} />
            <InfoRow icon="heart" label="Soins particuliers" value={it.care.specialCare} />
            <InfoRow icon="user" label="Vétérinaire" value={[it.care.vetName, it.care.vetPhone].filter(Boolean).join(' · ') || undefined} />
            <InfoRow icon="map-pin" label="Adresse" value={it.care.vetAddress} />
            <InfoRow icon="cpu" label="Puce électronique" value={it.care.microchip} />
            <Text variant="bodyStrong">Médicaments habituels</Text>
            {it.care.medications.length === 0 ? (
              <Text variant="callout" color="textMuted">
                Aucun traitement en cours.
              </Text>
            ) : (
              it.care.medications.map((m) => (
                <Text key={m.id} variant="callout" raw>
                  {[m.name, m.dosage, m.route, m.frequency, m.schedule].filter(Boolean).join(' · ')}
                </Text>
              ))
            )}
          </Card>
        ))
      )}
      <Button label="Fermer" variant="ghost" onPress={onClose} testID="care-close" />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  notice: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  flex: { flex: 1 },
  card: { gap: spacing.xs },
});

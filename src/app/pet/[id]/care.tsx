import { router, useLocalSearchParams } from 'expo-router';

import { CareForm } from '@/components/care/CareForm';
import { useCareSigning } from '@/components/care/useCareSigning';
import { Button, Screen, Text } from '@/components/ui';
import { useAppStore } from '@/store/useAppStore';

/** The care sheet of a pet, filled in again and signed (09/12/2026): every change asks for a new signature. */
export default function PetCare() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const pet = useAppStore((s) => s.pets.find((p) => p.id === id));
  const care = useCareSigning(pet?.name ?? '', pet?.care, () => id, () => router.back());
  if (!pet) return null;
  return (
    <Screen
      back
      title={`Les soins de ${pet.name}`}
      footer={
        <>
          {care.missing.length ? (
            <Text variant="caption" color="textMuted" align="center" testID="care-missing">
              {care.missing[0][0]}
            </Text>
          ) : null}
          <Button label="Relire et signer" missing={care.missing[0] ?? null} onPress={care.review} testID="care-review" />
        </>
      }>
      <Text variant="callout" color="textMuted">
        Le Pet Sitter suivra exactement ce que vous écrivez. Toute modification demande une nouvelle signature.
      </Text>
      <CareForm petName={pet.name} form={care.form} onChange={care.setForm} files={care.files} onFilesChange={care.setFiles} />
      {care.sheet}
    </Screen>
  );
}

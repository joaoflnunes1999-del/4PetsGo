import { router } from 'expo-router';
import { useState } from 'react';

import { AddressPicker, type PickedPlace } from '@/components/onboarding/AddressPicker';
import { OnboardingShell } from '@/components/onboarding/OnboardingShell';
import { Button, Input, Text } from '@/components/ui';
import { useAppStore } from '@/store/useAppStore';

export default function OwnerOnboarding() {
  const complete = useAppStore((s) => s.completeOwnerOnboarding);
  const [firstName, setFirstName] = useState('');
  const [place, setPlace] = useState<PickedPlace>();
  const valid = firstName.trim().length >= 2 && !!place;

  return (
    <OnboardingShell
      step={2}
      steps={3}
      title="Faisons connaissance"
      subtitle="Votre adresse sert à trouver des Pet Sitters près de chez vous. Elle n’est jamais affichée publiquement."
      footer={
        <Button
          testID="owner-continue"
          label="Créer le profil de mon animal"
          disabled={!valid}
          onPress={() => {
            if (!place) return;
            complete({ firstName, cityId: place.cityId, location: place.location });
            router.replace({ pathname: '/pet/new', params: { onboarding: '1' } });
          }}
        />
      }>
      <Input label="Prénom" value={firstName} onChangeText={setFirstName} placeholder="Ex. Julie" autoCapitalize="words" testID="owner-firstname" />
      <Text variant="title">Votre adresse</Text>
      <AddressPicker value={place} onChange={setPlace} />
    </OnboardingShell>
  );
}

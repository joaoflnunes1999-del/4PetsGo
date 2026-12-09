import { AddressPicker } from '@/components/onboarding/AddressPicker';
import { Sheet, Text } from '@/components/ui';
import { useAppStore } from '@/store/useAppStore';

/**
 * Where to search from: the device position, or an address. Same picker as the sign-up (founder's report,
 * 09/12/2026: no address was suggested here while typing), so the full address is suggested as you type and a
 * postal code alone still works. A place outside the launch zone is refused by the picker.
 */
export function LocationSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <Sheet visible={visible} onClose={onClose} title="Où chercher ?">
      <AddressPicker
        onChange={(place) => {
          if (!place) return;
          useAppStore.getState().setOwnerLocation(place.location, place.cityId);
          onClose();
        }}
      />
      <Text variant="caption" color="textMuted">
        La recherche se fait autour de votre code postal. Votre adresse n’est jamais affichée publiquement.
      </Text>
    </Sheet>
  );
}

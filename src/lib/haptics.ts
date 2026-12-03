import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

export type HapticKind = 'selection' | 'light' | 'medium' | 'success' | 'warning';

/**
 * A short vibration on the iPhone for the actions that matter (UX law 1, founder's plan of 02/12/2026): selection
 * for chips and toggles, light for buttons and likes, success when a request, an acceptance or a payment goes through.
 * Nothing on the web (no vibration API worth using there) and never an error.
 */
export function haptic(kind: HapticKind): void {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return;
  const run =
    kind === 'selection'
      ? Haptics.selectionAsync()
      : kind === 'success'
        ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
        : kind === 'warning'
          ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)
          : Haptics.impactAsync(kind === 'medium' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
  run.catch(() => undefined);
}

import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

export type HapticKind = 'selection' | 'light' | 'medium' | 'success' | 'warning' | 'error';

/**
 * A short vibration on the iPhone for the actions that matter (UX law 1, founder's plan of 02/12/2026): selection
 * for chips and toggles, light for buttons and likes, success when a request, an acceptance or a payment goes through.
 * Error: a continue button pressed with an answer missing (founder's request of 01/01/2027). On the web only this one
 * vibrates, where the browser allows it (Android; never Safari).
 */
export function haptic(kind: HapticKind): void {
  if (Platform.OS === 'web') {
    if (kind === 'error') (globalThis.navigator as { vibrate?: (p: number[]) => boolean } | undefined)?.vibrate?.([40, 60, 40]);
    return;
  }
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return;
  const run =
    kind === 'selection'
      ? Haptics.selectionAsync()
      : kind === 'success'
        ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
        : kind === 'warning' || kind === 'error'
          ? Haptics.notificationAsync(kind === 'error' ? Haptics.NotificationFeedbackType.Error : Haptics.NotificationFeedbackType.Warning)
          : Haptics.impactAsync(kind === 'medium' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
  run.catch(() => undefined);
}

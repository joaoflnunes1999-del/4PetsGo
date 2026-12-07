import { Dimensions, Platform } from 'react-native';

import { breakpointFor } from '@/features/layout/breakpoints';

/**
 * Where the wallet lives right now: a side-menu tab on tablet and computer, its own pushed screen on the phone
 * (founder's request, 07/12/2026: the Accueil feed took its tab, and a hidden tab route sends the phone back to
 * the first tab).
 */
export function walletPath(): '/wallet' | '/my-wallet' {
  return breakpointFor(Dimensions.get('window').width, Platform.OS === 'web') === 'phone' ? '/my-wallet' : '/wallet';
}

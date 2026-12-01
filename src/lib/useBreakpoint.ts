import { Platform, useWindowDimensions } from 'react-native';

import { breakpointFor, type Breakpoint } from '@/features/layout/breakpoints';

/** Current layout of the window (always `phone` in the iPhone app). */
export function useBreakpoint(): Breakpoint {
  const { width } = useWindowDimensions();
  return breakpointFor(width, Platform.OS === 'web');
}

/** True on a tablet or desktop browser: side navigation, dialogs, wider content. */
export const useIsWide = () => useBreakpoint() !== 'phone';

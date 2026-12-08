import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

import { refreshSittersOnOpen } from '@/store/accountSync';

/** Screens that show other Pet Sitters read them fresh when they open (no timer; at most once every 2 minutes). */
export function useSittersOnOpen(): void {
  useFocusEffect(useCallback(() => refreshSittersOnOpen(), []));
}

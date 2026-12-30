import { Image } from 'expo-image';
import { themeMode } from '@/theme';

const LOGO_HEIGHT = 30;

/**
 * The logo top left of both homes, Owner and Pet Sitter: the square then « 4PetsGo », like TikTok's header
 * (founder's request of 16/12/2026; house alone from 26/12/2026; the wordmark back, on both homes, 28/12/2026).
 * Also on the sign-in waiting screen, larger, above the ball-and-dog game (29/12/2026).
 * Logo T3 (30/12/2026): the cream square with the paw, then « 4Pets » in deep brown (cream at night) and « Go » in
 * terracotta. « Compact » layout (founder's choice B of 30/12/2026): a 28 pt square with a fine edge, then the name
 * at 21 pt; 1000 × 240, drawn by `scripts/brand-assets.mjs`.
 */
export function HomeLogo({ testID = 'home-logo', height = LOGO_HEIGHT }: { testID?: string; height?: number }) {
  return (
    <Image
      source={themeMode() === 'dark' ? require('@/assets/images/logo-header-night.png') : require('@/assets/images/logo-header.png')}
      style={{ height, width: (height * 1000) / 240 }}
      contentFit="contain"
      accessibilityRole="image"
      accessibilityLabel="4PetsGo"
      testID={testID}
    />
  );
}

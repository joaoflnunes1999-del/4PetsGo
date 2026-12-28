import { Image } from 'expo-image';
import { themeMode } from '@/theme';

const LOGO_HEIGHT = 30;

/**
 * The logo top left of both homes, Owner and Pet Sitter: the house then « 4PetsGo », like TikTok's header
 * (founder's request of 16/12/2026; house alone from 26/12/2026; the wordmark back, on both homes, 28/12/2026).
 * The logo's own colours (cream house and « Go », forest « 4Pets », gold spark); 971 × 240.
 */
export function HomeLogo({ testID = 'home-logo' }: { testID?: string }) {
  return (
    <Image
      source={themeMode() === 'dark' ? require('@/assets/images/logo-header-night.png') : require('@/assets/images/logo-header.png')}
      style={{ height: LOGO_HEIGHT, width: (LOGO_HEIGHT * 971) / 240 }}
      contentFit="contain"
      accessibilityRole="image"
      accessibilityLabel="4PetsGo"
      testID={testID}
    />
  );
}

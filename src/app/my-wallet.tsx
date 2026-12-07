import { WalletScreen } from '@/components/wallet/WalletScreen';

/**
 * Portefeuille, pushed from the Profile on the phone (founder's request, 07/12/2026: the Accueil feed took its tab).
 * A hidden tab route (`href: null`) sends the phone back to the first tab, hence its own screen.
 */
export default function WalletRoute() {
  return <WalletScreen />;
}

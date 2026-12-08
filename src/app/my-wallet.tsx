import { Redirect } from 'expo-router';

/** The wallet is inside the Profile since 08/12/2026 (founder's request): old links open the Profile. */
export default function WalletRedirect() {
  return <Redirect href="/profile" />;
}

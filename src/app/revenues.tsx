import { Redirect } from 'expo-router';

/** Old address of a side-menu tab (the side menu is gone, 07/12/2026): opens its own screen. */
export default function OldRevenuesRoute() {
  return <Redirect href="/my-revenues" />;
}

import { Redirect } from 'expo-router';

/** Old address of a side-menu tab (the side menu is gone, 07/12/2026): opens its own screen. */
export default function OldShowcaseRoute() {
  return <Redirect href="/my-showcase" />;
}

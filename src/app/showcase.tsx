import { Redirect } from 'expo-router';

/** The showcase is inside the Profile since 08/12/2026 (founder's request): old links open the Profile. */
export default function ShowcaseRedirect() {
  return <Redirect href="/profile" />;
}

import { Redirect } from 'expo-router';

import { useAppStore } from '@/store/useAppStore';

export default function Index() {
  const role = useAppStore((s) => s.role);
  const introSeen = useAppStore((s) => s.introSeen);
  const authPending = useAppStore((s) => s.authPending);
  // An account waiting for its e-mail confirmation stays on "Vérifiez votre boîte mail".
  if (authPending) return <Redirect href="/auth/check-email" />;
  // First launch: the showcase pages, then the sign-in screen.
  if (!role) return <Redirect href={introSeen ? '/welcome' : '/intro'} />;
  // Always the Accueil of the role (founder's request of 08/12/2026): the feed for a Pet Sitter.
  return <Redirect href={role === 'sitter' ? '/feed' : '/pets'} />;
}

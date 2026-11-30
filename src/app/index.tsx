import { Redirect } from 'expo-router';

import { useAppStore } from '@/store/useAppStore';

export default function Index() {
  const role = useAppStore((s) => s.role);
  const introSeen = useAppStore((s) => s.introSeen);
  // First launch: the showcase pages, then the sign-in screen.
  if (!role) return <Redirect href={introSeen ? '/welcome' : '/intro'} />;
  return <Redirect href={role === 'sitter' ? '/missions' : '/pets'} />;
}

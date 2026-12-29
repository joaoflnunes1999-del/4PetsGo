import { CharterSheet } from '@/components/charter/Charter';
import { CHARTER_VERSION, needsCharter } from '@/features/charter/charter';
import { useAppStore } from '@/store/useAppStore';

/**
 * Pet Sitters registered before the charter (or before its latest version) accept it at their next visit
 * (founder's decision of 29/12/2026). The sheet stays until they accept; the version then goes to the server with
 * the profile, which dates it.
 */
export function CharterGate() {
  const sitter = useAppStore((s) => (s.role === 'sitter' ? s.mySitter : undefined));
  const update = useAppStore((s) => s.updateMySitter);
  if (!needsCharter(sitter)) return null;
  return <CharterSheet visible onClose={() => undefined} onAccept={() => update({ charterVersion: CHARTER_VERSION })} />;
}

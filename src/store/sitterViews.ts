import { isSupabaseConfigured } from '@/lib/supabase';
import { recordSitterViews } from '@/lib/remote';
import { useAppStore } from '@/store/useAppStore';

/**
 * Pet Sitter statistics (03/12/2026): tells the server which real Pet Sitters a signed-in member was shown in a
 * search or opened. Each one is sent at most once a day from this device (the server counts once a day anyway),
 * grouped and sent after a short pause; never for demo Pet Sitters, never without an account.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const sent = new Set<string>();
const pending: Record<'impression' | 'profile_view', Set<string>> = { impression: new Set(), profile_view: new Set() };
let timer: ReturnType<typeof setTimeout> | undefined;

const today = () => new Date().toISOString().slice(0, 10);

function flush() {
  timer = undefined;
  for (const kind of ['impression', 'profile_view'] as const) {
    const ids = [...pending[kind]];
    pending[kind].clear();
    if (ids.length) recordSitterViews(kind, ids).catch(() => ids.forEach((id) => sent.delete(`${today()}:${kind}:${id}`)));
  }
}

export function noteSitterViews(kind: 'impression' | 'profile_view', sitterIds: (string | undefined)[]) {
  const s = useAppStore.getState();
  if (!isSupabaseConfigured || !s.sync?.uid || s.role !== 'owner') return;
  for (const id of sitterIds) {
    if (!id || !UUID.test(id) || id === s.sync.uid) continue;
    const key = `${today()}:${kind}:${id}`;
    if (sent.has(key)) continue;
    sent.add(key);
    pending[kind].add(id);
  }
  if (!timer && (pending.impression.size || pending.profile_view.size)) timer = setTimeout(flush, 1500);
}

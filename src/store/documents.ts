import { create } from 'zustand';

import type { CareFile } from '@/domain/types';
import type { DocumentKind, ProDocument } from '@/features/documents/documents';
import { fetchMyDocuments, uploadProDocument } from '@/lib/remote';
import { isSupabaseConfigured } from '@/lib/supabase';

import { pushNow, syncAccount } from './accountSync';
import { useAppStore } from './useAppStore';

type Done = { ok: true } | { ok: false; error: string };

/**
 * My professional documents (legal review, block B2, 31/12/2026), read when the profile editor or the Requests tab
 * opens; kept in memory only. Without a Supabase project (demo, E2E), a document added stays on this device, waiting.
 */
type DocumentState = {
  docs: ProDocument[];
  loaded: boolean;
  load: () => Promise<void>;
  add: (kind: DocumentKind, file: CareFile, expiresOn: string) => Promise<Done>;
};

export const useDocumentStore = create<DocumentState>()((set, get) => ({
  docs: [],
  loaded: false,
  load: async () => {
    if (!isSupabaseConfigured) return set({ loaded: true });
    const r = await fetchMyDocuments();
    if (r.ok) set({ docs: r.value, loaded: true });
  },
  add: async (kind, file, expiresOn) => {
    if (!isSupabaseConfigured) {
      const now = new Date().toISOString();
      const doc: ProDocument = { id: `doc_${Date.now()}`, kind, fileName: file.name, expiresOn, status: 'pending', replaced: false, createdAt: now };
      set({ docs: [doc, ...get().docs] });
      return { ok: true };
    }
    if (!useAppStore.getState().sync?.uid) await syncAccount();
    const uid = useAppStore.getState().sync?.uid;
    if (!uid) return { ok: false, error: 'Connexion à votre compte en cours… Réessayez dans un instant.' };
    try {
      await pushNow(); // the server checks the professional status before the document
    } catch {
      return { ok: false, error: 'Connexion à votre compte en cours… Réessayez dans un instant.' };
    }
    const r = await uploadProDocument(uid, kind, file, expiresOn);
    if (!r.ok) return r;
    await get().load();
    return { ok: true };
  },
}));

/**
 * The care sheet's actions (09/12/2026): save and sign, on the server when the member is signed in (prescriptions
 * in `care-files`, proof by `sign_pet_care`), on this device otherwise (demo, E2E). Screens never care where.
 */
import type { CareFile, PetProfile } from '@/domain/types';
import type { ChatMessage } from '@/features/chat/types';
import { ATTESTATION_VERSION, careReadText } from '@/features/care/careSheet';
import { isUuid } from '@/features/sync/rows';
import { emergencyText, type EmergencyAction } from '@/features/emergency/emergency';
import { deleteCareFile, fetchCareFiles, logEmergencyRemote, markCareReadRemote, signPetCareRemote, uploadCareFile } from '@/lib/remote';
import { isSupabaseConfigured } from '@/lib/supabase';

import { pushNow, refreshRequests, syncAccount } from './accountSync';
import { findSitter, useAppStore } from './useAppStore';

type Done = { ok: true } | { ok: false; error: string };
const SAVING = 'La fiche est encore en cours d’enregistrement. Réessayez dans un instant.';

/** Saves the sheet (its prescriptions included) and signs it. A failure leaves it saved but unsigned. */
export async function signCareAny(petId: string, care: PetProfile['care']): Promise<Done> {
  const st = useAppStore.getState();
  st.updatePet(petId, { care: { ...care, signedAt: undefined } });
  if (!isSupabaseConfigured) {
    useAppStore.getState().updatePet(petId, { care: { ...care, signedAt: new Date().toISOString() } });
    return { ok: true };
  }
  if (!useAppStore.getState().sync?.uid) await syncAccount();
  const uid = useAppStore.getState().sync?.uid;
  if (!uid) return { ok: false, error: SAVING };
  try {
    await pushNow();
  } catch {
    return { ok: false, error: SAVING };
  }
  const remoteId = isUuid(petId) ? petId : useAppStore.getState().sync?.remoteIds[petId];
  if (!remoteId || !useAppStore.getState().sync?.hashes[`care:${petId}`]) return { ok: false, error: SAVING };

  // Prescriptions: the server keeps exactly the ones of the sheet.
  const wanted = care.files ?? [];
  let onServer;
  try {
    onServer = await fetchCareFiles(remoteId);
  } catch {
    return { ok: false, error: SAVING };
  }
  for (const f of onServer) {
    if (!wanted.some((w) => w.path === f.storage_path)) {
      const r = await deleteCareFile(f.id, f.storage_path);
      if (!r.ok) return r;
    }
  }
  const files: CareFile[] = [];
  for (const f of wanted) {
    if (f.path) {
      files.push(f);
      continue;
    }
    const r = await uploadCareFile(uid, remoteId, f);
    if (!r.ok) return r;
    files.push({ ...f, path: r.value });
  }
  useAppStore.getState().updatePet(petId, { care: { ...care, files, signedAt: undefined } });

  const signed = await signPetCareRemote(remoteId, ATTESTATION_VERSION);
  if (!signed.ok) return signed;
  useAppStore.getState().updatePet(petId, { care: { ...care, files, signedAt: signed.value } });
  return { ok: true };
}

/** « J'ai lu la fiche de soins » (Pet Sitter): the Owner sees it in the chat. */
export async function markCareReadAny(requestId: string): Promise<Done> {
  const chat = useAppStore.getState().chats[requestId];
  if (!chat) return { ok: false, error: 'Chat indisponible' };
  if (!chat.remote) {
    const st = useAppStore.getState();
    const req = st.requests.find((r) => r.id === requestId);
    const handle = (req?.lockedSitterId && findSitter(req.lockedSitterId, st.mySitter)?.handle) || st.mySitter?.handle;
    const now = new Date().toISOString();
    const msg: ChatMessage = { id: `cr-${Date.now()}`, from: 'system', kind: 'event', body: careReadText(handle), createdAt: now };
    useAppStore.setState((s) => ({ chats: { ...s.chats, [requestId]: { ...chat, careReadAt: now, messages: [...chat.messages, msg] } } }));
    return { ok: true };
  }
  const r = await markCareReadRemote(chat.remote.missionId);
  if (!r.ok) return r;
  await refreshRequests();
  return { ok: true };
}

/** Writes an emergency action (call, vet search) in the mission chat for both parties (B7). Never blocks the call itself. */
export async function logEmergencyAny(requestId: string, action: EmergencyAction): Promise<Done> {
  const chat = useAppStore.getState().chats[requestId];
  if (!chat) return { ok: false, error: 'Chat indisponible' };
  if (!chat.remote) {
    const msg: ChatMessage = { id: `em-${Date.now()}`, from: 'system', kind: 'event', body: emergencyText(action), createdAt: new Date().toISOString() };
    useAppStore.setState((s) => ({ chats: { ...s.chats, [requestId]: { ...chat, messages: [...chat.messages, msg] } } }));
    return { ok: true };
  }
  const r = await logEmergencyRemote(chat.remote.missionId, action);
  if (!r.ok) return r;
  await refreshRequests();
  return { ok: true };
}

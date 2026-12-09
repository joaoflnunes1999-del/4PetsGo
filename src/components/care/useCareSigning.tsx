import { useState } from 'react';

import type { CareFile, PetProfile } from '@/domain/types';
import { careFormFor, careFormMissing, careFromForm, type CareForm } from '@/features/care/careSheet';
import { signCareAny } from '@/store/care';

import { CareSignSheet } from './CareSignSheet';

/**
 * The care sheet being filled in and signed, shared by the pet's creation (step « Soins ») and `pet/[id]/care`.
 * `onSigned` runs once the server (or, in the demo, this device) has the signature.
 */
export function useCareSigning(
  petName: string,
  care: PetProfile['care'] | undefined,
  /** The pet's id, created on the first « Je signe » during the pet's creation. */
  petId: () => string,
  onSigned: () => void,
) {
  const [form, setForm] = useState<CareForm>(() => careFormFor(care));
  const [files, setFiles] = useState<CareFile[]>(care?.files ?? []);
  const [open, setOpen] = useState(false);
  const [opened, setOpened] = useState(0);
  const missing = careFormMissing(form);
  const draft: PetProfile['care'] = { ...careFromForm(form, care ?? { medications: [] }), files };

  const sheet = (
    <CareSignSheet
      key={opened}
      visible={open}
      onClose={() => setOpen(false)}
      pet={petName}
      care={draft}
      onSign={async () => {
        const r = await signCareAny(petId(), draft);
        if (r.ok) {
          setOpen(false);
          onSigned();
        }
        return r;
      }}
    />
  );
  return { form, setForm, files, setFiles, missing, draft, review: () => {
      setOpened((n) => n + 1);
      setOpen(true);
    }, sheet };
}

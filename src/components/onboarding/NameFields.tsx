import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Chip, Input, RequiredMark, RevealTarget, Text } from '@/components/ui';
import type { Civility } from '@/domain/types';
import { handleStatus, seededRandom } from '@/features/account/signup';
import { uniqueHandle } from '@/features/owners/handle';
import { useDraft } from '@/store/drafts';
import { takenHandles, useAppStore } from '@/store/useAppStore';
import { spacing } from '@/theme';

export const CIVILITIES: { id: Civility; label: string }[] = [
  { id: 'mrs', label: 'Madame' },
  { id: 'mr', label: 'Monsieur' },
  { id: 'unsaid', label: 'Je préfère ne pas le dire' },
];

/**
 * The first sign-up slide of both roles (founder's requests of 17/12/2026): civility (Madame, Monsieur, or rather
 * not say), first name, last name and username. The username is suggested from the first name until edited by
 * hand, free whatever the case. Every value is a draft kept on the device until the account is made.
 */
export function useNameFields(prefix: 'owner' | 'sitter', social?: { firstName?: string; lastName?: string }) {
  const [civility, setCivility] = useDraft<Civility | undefined>(`signup:${prefix}:civility`, undefined);
  const [typedFirstName, setFirstName] = useDraft<string | undefined>(`signup:${prefix}:firstName`, undefined);
  const [typedLastName, setLastName] = useDraft<string | undefined>(`signup:${prefix}:lastName`, undefined);
  const firstName = typedFirstName ?? social?.firstName ?? '';
  const lastName = typedLastName ?? social?.lastName ?? '';
  const [seed] = useState(() => Math.random());
  const [handleTyped, setHandleTyped] = useDraft<string | undefined>(`signup:${prefix}:handle`, undefined);
  const owner = useAppStore((s) => s.owner);
  const mySitter = useAppStore((s) => s.mySitter);
  const taken = takenHandles({ owner, mySitter });
  const suggested = firstName.trim() ? uniqueHandle(firstName, taken, seededRandom(seed)) : '';
  const handle = (handleTyped ?? suggested).replace(/^@/, '').trim();
  const status = handleStatus(handle, taken);
  // What is missing on this slide, in the order of the fields, with the field to reveal.
  const missing: [string, string] | undefined = !civility
    ? ['Indiquez votre civilité.', 'civility']
    : firstName.trim().length < 2
      ? ['Indiquez votre prénom.', 'firstname']
      : !lastName.trim()
        ? ['Indiquez votre nom.', 'lastname']
        : status !== 'free'
          ? ['Choisissez un nom d’utilisateur disponible.', 'handle']
          : undefined;
  return {
    prefix,
    civility,
    setCivility,
    firstName,
    setFirstName,
    lastName,
    setLastName,
    handle,
    setHandle: (t: string) => setHandleTyped(t.replace(/\s/g, '')),
    status,
    missing,
    ok: !missing,
  };
}

export function NameFields({ fields }: { fields: ReturnType<typeof useNameFields> }) {
  const { prefix, civility, setCivility, firstName, setFirstName, lastName, setLastName, handle, setHandle, status } = fields;
  return (
    <>
      <RevealTarget id="civility">
        <View style={styles.group}>
          <View style={styles.labelRow}>
            <Text variant="label" color="textMuted">
              Civilité
            </Text>
            <RequiredMark />
          </View>
          <View style={styles.chips} accessibilityRole="radiogroup">
            {CIVILITIES.map((c) => (
              <Chip key={c.id} label={c.label} selected={civility === c.id} onPress={() => setCivility(c.id)} testID={`${prefix}-civility-${c.id}`} />
            ))}
          </View>
        </View>
      </RevealTarget>
      <RevealTarget id="firstname">
        <Input label="Prénom" required value={firstName} onChangeText={setFirstName} autoCapitalize="words" autoComplete="given-name" testID={`${prefix}-firstname`} />
      </RevealTarget>
      <RevealTarget id="lastname">
        <Input label="Nom" required value={lastName} onChangeText={setLastName} autoCapitalize="words" autoComplete="family-name" testID={`${prefix}-lastname`} />
      </RevealTarget>
      <RevealTarget id="handle">
        <Input
          label="Nom d’utilisateur"
          required
          value={handle}
          onChangeText={setHandle}
          autoCapitalize="none"
          autoCorrect={false}
          leading={
            <Text variant="body" color="textMuted">
              @
            </Text>
          }
          error={status === 'taken' ? 'Ce nom d’utilisateur est déjà pris.' : status === 'invalid' ? '3 à 24 lettres ou chiffres, en commençant par une lettre.' : undefined}
          helper={status === 'free' ? 'Ce nom d’utilisateur est disponible. Il ne pourra plus être modifié.' : 'Proposé à partir de votre prénom, vous pouvez le modifier.'}
          helperColor={status === 'free' ? 'success' : 'textMuted'}
          testID={`${prefix}-handle`}
        />
      </RevealTarget>
    </>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.xs },
  labelRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.xxs, marginLeft: spacing.xxs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});

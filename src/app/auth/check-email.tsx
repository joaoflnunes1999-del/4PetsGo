import { router } from 'expo-router';
import { useState } from 'react';

import { AuthFrame } from '@/components/auth/AuthFrame';
import { Button, Text } from '@/components/ui';
import { resendConfirmation } from '@/lib/supabase';
import { useAppStore } from '@/store/useAppStore';
import { Captcha } from '@/components/auth/Captcha';

/**
 * After an e-mail + password sign-up (founder's decision, 01/12/2026): the account stays locked until the member
 * opens the confirmation link. The link comes back to /auth/callback; otherwise "J'ai confirmé" leads to sign-in.
 */
export default function CheckEmail() {
  const pending = useAppStore((s) => s.authPending);
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState<string>();
  const [error, setError] = useState<string>();
  const email = pending?.email ?? '';

  const resend = async () => {
    setBusy(true);
    setError(undefined);
    const e = await resendConfirmation(email);
    setBusy(false);
    if (e) setError(e);
    else setInfo('E-mail de confirmation renvoyé. Pensez à regarder dans les spams.');
  };

  return (
    <AuthFrame icon="mail" title="Vérifiez votre boîte mail" testID="check-email">
      <Text variant="body" align="center">
        Nous avons envoyé un lien de confirmation à{' '}
        <Text variant="bodyStrong" raw>
          {email}
        </Text>
        . Ouvrez-le pour activer votre compte.
      </Text>
      <Text variant="caption" color="textMuted" align="center">
        Rien reçu ? Regardez dans les spams, ou renvoyez l’e-mail.
      </Text>
      <Button label="J’ai confirmé mon adresse" onPress={() => router.replace('/welcome?signin=1')} testID="check-email-done" />
      <Captcha />
      <Button label="Renvoyer l’e-mail" variant="secondary" loading={busy} disabled={!email} onPress={resend} testID="check-email-resend" />
      {info ? (
        <Text variant="caption" color="success" align="center">
          {info}
        </Text>
      ) : null}
      {error ? (
        <Text variant="caption" color="danger" align="center">
          {error}
        </Text>
      ) : null}
    </AuthFrame>
  );
}

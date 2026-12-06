import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useState } from 'react';

import { AuthFrame } from '@/components/auth/AuthFrame';
import { passwordFieldsError } from '@/components/auth/useSignIn';
import { AnimatedIcon, Button, Input, Tappable, Text } from '@/components/ui';
import { exchangeAuthCode, updatePassword, verifyEmailLink } from '@/lib/supabase';
import { isAdminSession } from '@/store/accountSync';
import { ADMIN_ROUTE } from '@/lib/admin';

/** "Mot de passe oublié" link (fourpetsgo://auth/reset): choose a new password. */
export default function ResetPassword() {
  // `code` (older e-mails, PKCE) or `token_hash` (our own e-mails, which link to 4petsgo.com: works in any browser).
  const { code, token_hash: tokenHash } = useLocalSearchParams<{ code?: string; token_hash?: string }>();
  const [ready, setReady] = useState(!code && !tokenHash);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [done, setDone] = useState(false);
  const errors = passwordFieldsError(password, confirm);
  const valid = password.length > 0 && password === confirm && !errors.password;

  useEffect(() => {
    if (!code && !tokenHash) return;
    (tokenHash ? verifyEmailLink(tokenHash, 'recovery') : exchangeAuthCode(code!)).then((e) => {
      if (e) setError('Le lien a expiré. Demandez un nouvel e-mail depuis « Mot de passe oublié ? ».');
      setReady(true);
    });
  }, [code, tokenHash]);

  const save = async () => {
    setBusy(true);
    setError(undefined);
    const e = await updatePassword(password);
    setBusy(false);
    if (e) setError(e);
    else setDone(true);
  };

  if (done) {
    return (
      <AuthFrame icon="check-circle" title="Mot de passe modifié" testID="reset-done">
        <Text variant="body" align="center">
          Votre nouveau mot de passe est enregistré.
        </Text>
        <Button label="Continuer" onPress={async () => router.replace((await isAdminSession()) ? (ADMIN_ROUTE as Href) : '/')} />
      </AuthFrame>
    );
  }
  return (
    <AuthFrame icon="lock" title="Nouveau mot de passe" testID="reset-password">
      <Input
        label="Nouveau mot de passe"
        value={password}
        onChangeText={setPassword}
        secureTextEntry={!show}
        autoCapitalize="none"
        autoComplete="new-password"
        error={errors.password}
        helper="Au moins 8 caractères, dont une lettre et un chiffre"
        trailing={
          <Tappable accessibilityRole="button" accessibilityLabel={show ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} onPress={() => setShow(!show)}>
            <AnimatedIcon name={show ? 'eye-off' : 'eye'} size={20} color="textMuted" />
          </Tappable>
        }
        testID="reset-password-input"
      />
      <Input
        label="Confirmation du mot de passe"
        value={confirm}
        onChangeText={setConfirm}
        secureTextEntry={!show}
        autoCapitalize="none"
        autoComplete="new-password"
        error={errors.confirm}
        testID="reset-password-confirm"
      />
      <Button label="Enregistrer" disabled={!ready || !valid} loading={busy} onPress={save} testID="reset-save" />
      {error ? (
        <Text variant="caption" color="danger" align="center">
          {error}
        </Text>
      ) : null}
    </AuthFrame>
  );
}

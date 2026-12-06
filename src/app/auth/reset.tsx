import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useState } from 'react';

import { AuthFrame } from '@/components/auth/AuthFrame';
import { passwordFieldsError } from '@/components/auth/useSignIn';
import { AnimatedIcon, Button, Input, Tappable, Text } from '@/components/ui';
import { exchangeAuthCode, updatePassword, verifyEmailLink } from '@/lib/supabase';
import { isAdminSession, landingWithoutProfile, syncAccount } from '@/store/accountSync';
import { useAppStore } from '@/store/useAppStore';
import { ADMIN_ROUTE } from '@/lib/admin';
import { currentUser } from '@/lib/remote';

/**
 * "Mot de passe oublié" link (fourpetsgo://auth/reset): choose a new password. Only for the account of the link
 * (founder's report, 06/12/2026): a link that fails (expired, already used) never shows the form, so a session of
 * another account open in this browser can never get its password changed; the account's address is shown above
 * the form.
 */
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
  const [linkFailed, setLinkFailed] = useState(false);
  const [account, setAccount] = useState<string>();
  const errors = passwordFieldsError(password, confirm);
  const valid = password.length > 0 && password === confirm && !errors.password;

  useEffect(() => {
    if (!code && !tokenHash) return;
    let alive = true;
    (tokenHash ? verifyEmailLink(tokenHash, 'recovery') : exchangeAuthCode(code!)).then(async (e) => {
      if (!alive) return;
      if (e) {
        setLinkFailed(true);
        return;
      }
      const user = await currentUser().catch(() => undefined);
      if (!alive) return;
      setAccount(user?.email);
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, [code, tokenHash]);

  // After the new password, straight into the account (founder's report, 06/12/2026: « / » sent the member to the
  // showcase pages or the e-mail sign-in, the account not being loaded yet on this device).
  const [leaving, setLeaving] = useState(false);
  const carryOn = async () => {
    setLeaving(true);
    if (await isAdminSession()) return router.replace(ADMIN_ROUTE as Href);
    await syncAccount();
    const role = useAppStore.getState().role;
    router.replace((role ? (role === 'sitter' ? '/missions' : '/pets') : await landingWithoutProfile()) as Href);
  };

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
        <Button label="Continuer" loading={leaving} onPress={carryOn} testID="reset-continue" />
      </AuthFrame>
    );
  }
  if (linkFailed) {
    return (
      <AuthFrame icon="alert-circle" title="Ce lien a expiré" testID="reset-link-failed">
        <Text variant="body" align="center">
          Ce lien n’est plus valable ou a déjà été utilisé. Demandez un nouvel e-mail depuis « Mot de passe oublié ? ».
        </Text>
        <Button label="Recevoir un nouveau lien" onPress={() => router.replace('/welcome?signin=1' as Href)} testID="reset-new-link" />
      </AuthFrame>
    );
  }
  return (
    <AuthFrame icon="lock" title="Nouveau mot de passe" testID="reset-password">
      {account ? (
        <Text variant="callout" color="textMuted" align="center" testID="reset-account">
          Pour le compte
        </Text>
      ) : null}
      {account ? (
        <Text variant="title" align="center" raw>
          {account}
        </Text>
      ) : null}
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

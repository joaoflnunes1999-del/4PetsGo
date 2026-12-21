import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useState } from 'react';

import { AuthFrame } from '@/components/auth/AuthFrame';
import { passwordFieldsError } from '@/components/auth/useSignIn';
import { AnimatedIcon, Button, Input, Tappable, Text } from '@/components/ui';
import { MFA_CODE_REQUIRED, updatePassword, verifyEmailLink } from '@/lib/supabase';
import { isAdminSession, landingWithoutProfile, syncAccount } from '@/store/accountSync';
import { useAppStore } from '@/store/useAppStore';
import { ADMIN_ROUTE, verifiedTotp, verifyTotp } from '@/lib/admin';
import { currentUser } from '@/lib/remote';

/**
 * "Mot de passe oublié" link (fourpetsgo://auth/reset): choose a new password. Only for the account of the link
 * (founder's report, 06/12/2026): a link that fails (expired, already used) never shows the form, so a session of
 * another account open in this browser can never get its password changed; the account's address is shown above
 * the form.
 */
export default function ResetPassword() {
  // `token_hash` of our own e-mails, which link to 4petsgo.com: works in any browser.
  const { token_hash: tokenHash } = useLocalSearchParams<{ token_hash?: string }>();
  const [ready, setReady] = useState(!tokenHash);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [done, setDone] = useState(false);
  const [linkFailed, setLinkFailed] = useState(false);
  const [account, setAccount] = useState<string>();
  // Account with two-step verification (the admin account): its 6-digit code before the new password.
  const [factorId, setFactorId] = useState<string>();
  const [code, setCode] = useState('');
  const errors = passwordFieldsError(password, confirm);
  const valid = password.length > 0 && password === confirm && !errors.password;

  useEffect(() => {
    if (!tokenHash) return;
    let alive = true;
    verifyEmailLink(tokenHash, 'recovery').then(async (e) => {
      if (!alive) return;
      if (e) {
        setLinkFailed(true);
        return;
      }
      const user = await currentUser().catch(() => undefined);
      if (!alive) return;
      setAccount(user?.email);
      const factor = await verifiedTotp().catch(() => undefined);
      if (!alive) return;
      setFactorId(factor);
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, [tokenHash]);

  // After the new password, straight into the account (founder's report, 06/12/2026: « / » sent the member to the
  // showcase pages or the e-mail sign-in, the account not being loaded yet on this device).
  const [leaving, setLeaving] = useState(false);
  const carryOn = async () => {
    setLeaving(true);
    if (await isAdminSession()) return router.replace(ADMIN_ROUTE as Href);
    await syncAccount();
    const role = useAppStore.getState().role;
    router.replace((role ? '/' : landingWithoutProfile()) as Href);
  };

  const save = async () => {
    setBusy(true);
    setError(undefined);
    if (factorId) {
      const wrong = await verifyTotp(factorId, code);
      if (wrong) {
        setBusy(false);
        setError(wrong);
        return;
      }
    }
    const e = await updatePassword(password);
    setBusy(false);
    // Two-step verification met only now (session opened elsewhere): ask for the code.
    if (e === MFA_CODE_REQUIRED && !factorId) setFactorId(await verifiedTotp().catch(() => undefined));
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
      {factorId ? (
        <Input
          label="Code de double authentification"
          value={code}
          onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
          keyboardType="number-pad"
          autoComplete="one-time-code"
          helper="Le code à 6 chiffres de votre application d’authentification"
          testID="reset-mfa-code"
        />
      ) : null}
      <Button label="Enregistrer" disabled={!ready || !valid || (!!factorId && code.length !== 6)} loading={busy} onPress={save} testID="reset-save" />
      {error ? (
        <Text variant="caption" color="danger" align="center">
          {error}
        </Text>
      ) : null}
    </AuthFrame>
  );
}

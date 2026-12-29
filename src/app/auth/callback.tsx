import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform } from 'react-native';

import { AuthFrame } from '@/components/auth/AuthFrame';
import { Button, Text } from '@/components/ui';
import { authErrorFrom, exchangeAuthCode, finishGoogleSignIn, resendConfirmation, verifyEmailLink } from '@/lib/supabase';
import { currentUser } from '@/lib/remote';
import { isAdminSession, landingWithoutProfile, takeSignupNext, rememberSignupForm, syncAccount } from '@/store/accountSync';
import { takeReturnTo } from '@/components/navigation/DeepLinkGate';
import { ADMIN_ROUTE } from '@/lib/admin';
import { useAppStore } from '@/store/useAppStore';
import { colors } from '@/theme';
import { Captcha } from '@/components/auth/Captcha';

type Outcome = 'working' | 'confirmed' | 'expired' | 'provider';

/** Where the link came back with an error: query string, or the fragment (#error=…) on the web. */
function linkError(params: Record<string, string | undefined>) {
  if (params.error_code || params.error) return { code: params.error_code ?? params.error, description: params.error_description };
  if (Platform.OS === 'web' && typeof window !== 'undefined') return authErrorFrom(window.location.href);
  return undefined;
}

/**
 * Where the confirmation e-mail and Google sign-in come back (fourpetsgo://auth/callback, or /auth/callback on the
 * web). Every case ends on a clear screen, never an error page:
 * - a one-time `code` (or a `token_hash` link) becomes a session, then the member carries on where the sign-up left off;
 * - the link was opened in another browser or device: the address is confirmed anyway, the member signs in;
 * - the link expired: a new e-mail can be sent from here;
 * - Google did not finish: back to the entry screen with the e-mail sign-in.
 */
export default function AuthCallback() {
  const params = useLocalSearchParams<{ code?: string; token_hash?: string; type?: string; error?: string; error_code?: string; error_description?: string }>();
  const [outcome, setOutcome] = useState<Outcome>('working');
  const [info, setInfo] = useState<string>();
  const pendingEmail = useAppStore((s) => s.authPending?.email);

  useEffect(() => {
    let alive = true;
    const err = linkError(params);
    const finish = async (e: string | undefined) => {
      if (!alive) return;
      if (e) {
        // The code was already used (this page was opened or reloaded twice) but the session is open: carry on.
        const user = await currentUser().catch(() => undefined);
        if (!alive) return;
        if (!user) {
          // An e-mail link: the address was confirmed by the link itself, only the session could not be opened in
          // this browser. Google or Apple: the sign-in did not finish (never "Adresse confirmée", founder's report
          // of 02/12/2026).
          setOutcome(params.type === 'signup' || useAppStore.getState().authPending ? 'confirmed' : 'provider');
          return;
        }
      }
      const pending = useAppStore.getState().authPending;
      // The admin account goes to its dashboard before anything is synced.
      if (await isAdminSession()) {
        if (alive) router.replace(ADMIN_ROUTE as Href);
        return;
      }
      // Sends the profile made at sign-up, or loads the account already on the server.
      await syncAccount();
      if (!alive) return;
      useAppStore.getState().setAuthPending(undefined);
      // A Google or Apple account without a 4PetsGo profile yet goes straight to "Owner or Pet Sitter?".
      const role = useAppStore.getState().role;
      // An account that already had a profile: the sign-up form it came from is not needed any more.
      if (role) rememberSignupForm(undefined);
      const next = role ? (takeReturnTo() ?? pending?.next ?? takeSignupNext() ?? '/') : landingWithoutProfile();
      if (!alive) return;
      router.replace(next as Href);
    };
    if (err) {
      // Defer to the next tick: the screen settles before showing the outcome.
      setTimeout(() => alive && setOutcome(/expired|otp/i.test(`${err.code} ${err.description}`) ? 'expired' : params.type === 'signup' ? 'confirmed' : 'provider'), 0);
    } else if (Platform.OS === 'web' && typeof window !== 'undefined' && /[#&]id_token=/.test(window.location.hash)) {
      // Google on the web: the ID token came back to our own address (choice B of 12/12/2026).
      const href = window.location.href;
      window.history.replaceState(null, '', window.location.pathname);
      finishGoogleSignIn(href).then(finish);
    } else if (params.token_hash) verifyEmailLink(params.token_hash, params.type ?? 'signup').then(finish);
    else if (params.code) exchangeAuthCode(params.code).then(finish);
    // Nothing to read: « Adresse confirmée » only after a sign-up waiting for its e-mail (never after Google).
    else setTimeout(() => alive && setOutcome(useAppStore.getState().authPending ? 'confirmed' : 'provider'), 0);
    return () => {
      alive = false;
    };
    // The link is read once, when the screen opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (outcome === 'working') {
    return (
      <AuthFrame icon="check-circle" title="Connexion en cours…" game>
        <ActivityIndicator color={colors.primary} />
      </AuthFrame>
    );
  }
  if (outcome === 'expired') {
    return (
      <AuthFrame icon="clock" title="Ce lien a expiré" testID="auth-callback-expired">
        <Text variant="body" align="center">
          Par sécurité, les liens de confirmation ne servent qu’une fois et pendant une durée limitée. Demandez-en un nouveau.
        </Text>
        {info ? (
          <Text variant="callout" color="success" align="center">
            {info}
          </Text>
        ) : null}
        {pendingEmail ? <Captcha /> : null}
        {pendingEmail ? (
          <Button
            label="Recevoir un nouveau lien"
            onPress={async () => {
              const e = await resendConfirmation(pendingEmail);
              setInfo(e ?? 'Un nouvel e-mail vient de partir. Pensez à regarder dans les spams.');
            }}
            testID="auth-callback-resend"
          />
        ) : null}
        <Button label="Me connecter" variant={pendingEmail ? 'secondary' : 'primary'} onPress={() => router.replace('/welcome?signin=1')} testID="auth-callback-signin" />
      </AuthFrame>
    );
  }
  if (outcome === 'provider') {
    return (
      <AuthFrame icon="log-in" title="Connexion interrompue" testID="auth-callback-provider">
        <Text variant="body" align="center">
          La connexion n’a pas pu aboutir cette fois-ci. Vous pouvez réessayer ou continuer avec votre e-mail.
        </Text>
        <Button label="Continuer avec un e-mail" onPress={() => router.replace('/welcome?signin=1')} testID="auth-callback-email" />
        <Button label="Revenir à l’accueil" variant="secondary" onPress={() => router.replace('/welcome')} />
      </AuthFrame>
    );
  }
  // Opened on another device or browser (or twice): the address is confirmed anyway, the member just signs in.
  return (
    <AuthFrame icon="check-circle" title="Adresse confirmée" testID="auth-callback">
      <Text variant="body" align="center">
        Votre adresse e-mail est confirmée. Connectez-vous avec votre e-mail et votre mot de passe pour continuer.
      </Text>
      <Button label="Me connecter" onPress={() => router.replace('/welcome?signin=1')} testID="auth-callback-signin" />
    </AuthFrame>
  );
}

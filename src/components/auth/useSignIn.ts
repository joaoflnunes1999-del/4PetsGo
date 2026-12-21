import * as AppleAuthentication from 'expo-apple-authentication';
import { router, type Href } from 'expo-router';
import { useState } from 'react';

import { passwordError } from '@/features/account/signup';
import {
  isValidEmail,
  resendConfirmation,
  sendPasswordReset,
  signInWithAppleToken,
  signInWithEmailPassword,
  signInWithGoogle,
} from '@/lib/supabase';
import { isAdminSession, landingWithoutProfile, takeSignupNext, syncAccount } from '@/store/accountSync';
import { takeReturnTo } from '@/components/navigation/DeepLinkGate';
import { ADMIN_ROUTE } from '@/lib/admin';
import { useAppStore } from '@/store/useAppStore';

/** choices → email (e-mail + password) → forgot → forgotSent. */
export type SignInStep = 'choices' | 'email' | 'forgot' | 'forgotSent';

/**
 * Entry screen sign-in (founder's decision, 01/12/2026): Google, Apple (iPhone), or e-mail + password.
 * An account whose address is not confirmed yet cannot sign in (Supabase refuses it): the screen says so and
 * offers to send the confirmation e-mail again.
 */
export function useSignIn(initialStep: SignInStep = 'choices') {
  const [step, setStep] = useState<SignInStep>(initialStep);
  const [email, setEmail] = useState(useAppStore.getState().authPending?.email ?? '');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState<'google' | 'email' | 'resend' | 'forgot'>();
  const [error, setError] = useState<string>();
  const [info, setInfo] = useState<string>();
  const [unconfirmed, setUnconfirmed] = useState(false);

  const afterSignIn = async () => {
    // A member who just confirmed their address carries on where the sign-up left off; an account that already
    // exists on the server (another device) is loaded first.
    const pending = useAppStore.getState().authPending;
    if (await isAdminSession()) return router.replace(ADMIN_ROUTE as Href);
    await syncAccount();
    useAppStore.getState().setAuthPending(undefined);
    // A Google or Apple account without a 4PetsGo profile yet goes straight to "Owner or Pet Sitter?".
    const role = useAppStore.getState().role;
    router.replace((role ? (takeReturnTo() ?? pending?.next ?? takeSignupNext() ?? '/') : landingWithoutProfile()) as Href);
  };
  const go = (next: SignInStep) => {
    setError(undefined);
    setInfo(undefined);
    setUnconfirmed(false);
    setStep(next);
  };

  const signIn = async () => {
    setBusy('email');
    setError(undefined);
    setInfo(undefined);
    const r = await signInWithEmailPassword(email, password);
    setBusy(undefined);
    setUnconfirmed(!!r.unconfirmed);
    if (r.error) setError(r.error);
    else await afterSignIn();
  };
  const resend = async () => {
    setBusy('resend');
    const e = await resendConfirmation(email);
    setBusy(undefined);
    if (e) setError(e);
    else {
      setError(undefined);
      setInfo('E-mail de confirmation renvoyé. Pensez à regarder dans les spams.');
    }
  };
  const forgot = async () => {
    setBusy('forgot');
    setError(undefined);
    const e = await sendPasswordReset(email);
    setBusy(undefined);
    if (e) setError(e);
    else setStep('forgotSent');
  };
  const google = async () => {
    setBusy('google');
    setError(undefined);
    const e = await signInWithGoogle();
    setBusy(undefined);
    if (e === 'cancelled' || e === 'redirecting') return;
    if (e) setError(e);
    // On the web the page leaves for Google and comes back to /auth/callback.
    else await afterSignIn();
  };
  const apple = async () => {
    setError(undefined);
    try {
      const cred = await AppleAuthentication.signInAsync({
        requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
      });
      if (!cred.identityToken) return;
      const e = await signInWithAppleToken(cred.identityToken);
      if (e) setError(e);
      else await afterSignIn();
    } catch (err) {
      if ((err as { code?: string }).code !== 'ERR_REQUEST_CANCELED') setError('La connexion avec Apple a échoué.');
    }
  };

  return {
    step,
    go,
    email,
    setEmail: (t: string) => {
      setEmail(t);
      setError(undefined);
      setUnconfirmed(false);
    },
    emailValid: isValidEmail(email),
    password,
    setPassword: (t: string) => {
      setPassword(t);
      setError(undefined);
    },
    canSignIn: isValidEmail(email) && password.length > 0,
    busy,
    error,
    info,
    unconfirmed,
    signIn,
    resend,
    forgot,
    google,
    apple,
  };
}

/** Shared by the sign-up forms: an error message for the password and its confirmation, if any. */
export function passwordFieldsError(password: string, confirm: string): { password?: string; confirm?: string } {
  return {
    password: password ? passwordError(password) : undefined,
    confirm: confirm && confirm !== password ? 'Les mots de passe ne correspondent pas' : undefined,
  };
}

import * as AppleAuthentication from 'expo-apple-authentication';
import { router } from 'expo-router';
import { useState } from 'react';

import { isValidEmail, sendEmailCode, signInWithAppleToken, verifyEmailCode } from '@/lib/supabase';

export type SignInStep = 'choices' | 'email' | 'code';

/** Sign in with Apple (iOS) or with a 6-digit code sent by e-mail (Supabase Auth), as used on the entry screen. */
export function useSignIn() {
  const [step, setStep] = useState<SignInStep>('choices');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const afterSignIn = () => router.replace('/');
  const go = (next: SignInStep) => {
    setError(undefined);
    setStep(next);
  };

  const send = async () => {
    setBusy(true);
    setError(undefined);
    const e = await sendEmailCode(email);
    setBusy(false);
    if (e) setError(e);
    else setStep('code');
  };
  const verify = async () => {
    setBusy(true);
    setError(undefined);
    const e = await verifyEmailCode(email, code);
    setBusy(false);
    if (e) setError(e);
    else afterSignIn();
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
      else afterSignIn();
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
    },
    emailValid: isValidEmail(email),
    code,
    setCode,
    busy,
    error,
    send,
    verify,
    apple,
  };
}

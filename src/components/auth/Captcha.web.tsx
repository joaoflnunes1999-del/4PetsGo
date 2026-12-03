import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { useIsFocused } from 'expo-router';

import { captcha, TURNSTILE_SITE_KEY } from '@/features/security/captcha';
import { useLanguage } from '@/i18n';

/**
 * Cloudflare Turnstile on the web app (founder's request, 02/12/2026). Managed mode: most of the time it solves
 * itself; when Cloudflare has a doubt, the member ticks a box. Its token goes to `captcha` (one Supabase call).
 */
type Turnstile = {
  render(el: HTMLElement, opts: Record<string, unknown>): string;
  reset(id: string): void;
  remove(id: string): void;
};

let loading: Promise<Turnstile> | undefined;
function loadTurnstile(): Promise<Turnstile> {
  const w = window as unknown as { turnstile?: Turnstile };
  if (w.turnstile) return Promise.resolve(w.turnstile);
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true;
    s.onload = () => (w.turnstile ? resolve(w.turnstile) : reject(new Error('turnstile')));
    s.onerror = () => {
      loading = undefined;
      reject(new Error('turnstile'));
    };
    document.head.appendChild(s);
  });
  return loading;
}

/**
 * Only on the screen in view: a screen prepared in advance (UX law 9) or left behind in the stack has no widget,
 * so a single Turnstile ever feeds the token.
 */
export function Captcha() {
  return useIsFocused() ? <CaptchaWidget /> : null;
}

function CaptchaWidget() {
  const host = useRef<HTMLElement | null>(null);
  const language = useLanguage();
  useEffect(() => {
    if (!captcha.enabled) return;
    let id: string | undefined;
    let alive = true;
    let stopReset: (() => void) | undefined;
    loadTurnstile()
      .then((t) => {
        if (!alive || !host.current) return;
        id = t.render(host.current, {
          sitekey: TURNSTILE_SITE_KEY,
          language,
          theme: 'light',
          size: 'flexible',
          callback: (token: string) => captcha.setToken(token),
          'expired-callback': () => captcha.setToken(undefined),
          'error-callback': () => captcha.setToken(undefined),
        });
        stopReset = captcha.onReset(() => id && t.reset(id));
      })
      .catch(() => {
        // Turnstile unreachable: no waiting; Supabase decides and the form shows its message.
        captcha.setUnavailable();
      });
    return () => {
      alive = false;
      stopReset?.();
      if (id) (window as unknown as { turnstile?: Turnstile }).turnstile?.remove(id);
    };
  }, [language]);
  if (!captcha.enabled) return null;
  return <View ref={host as never} style={styles.box} testID="captcha" />;
}

const styles = StyleSheet.create({ box: { width: '100%', minHeight: 0, alignItems: 'center' } });

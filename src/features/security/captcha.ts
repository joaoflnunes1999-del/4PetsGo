/**
 * Anti-bot check for e-mail accounts (founder's request, 02/12/2026): Cloudflare Turnstile, which Supabase Auth
 * verifies itself once its secret key is saved in the project (Authentication › Attack Protection). The app only
 * knows the public site key (EXPO_PUBLIC_TURNSTILE_SITE_KEY); without it nothing is shown and nothing changes.
 *
 * The widget (components/auth/Captcha) hands its token here; the auth calls of lib/supabase.ts take it just before
 * calling Supabase (a token is valid once), and the widget is then asked for a fresh one.
 */
type Listener = () => void;

export function createCaptchaBox(enabled: boolean) {
  let token: string | undefined;
  // The widget could not load (network, blocker): no waiting, Supabase decides and the form shows its message.
  let unavailable = false;
  const waiters = new Set<Listener>();
  const resetters = new Set<Listener>();
  return {
    enabled,
    /** The widget solved a challenge (or its token expired: undefined). */
    setToken(t: string | undefined) {
      token = t;
      if (t) waiters.forEach((w) => w());
    },
    /** The Turnstile script could not load: calls stop waiting for a token. */
    setUnavailable() {
      unavailable = true;
      waiters.forEach((w) => w());
    },
    /** The widget asks to be told when its token has been used, to get a new one. */
    onReset(fn: Listener) {
      resetters.add(fn);
      return () => {
        resetters.delete(fn);
      };
    },
    /**
     * A token for one Supabase call: at once if the widget has one, otherwise as soon as the member solves the
     * challenge (most of the time it solves itself). Undefined when captcha is off, or after `timeoutMs`.
     */
    take(timeoutMs = 15000): Promise<string | undefined> {
      if (!enabled || unavailable) return Promise.resolve(undefined);
      const consume = () => {
        const t = token;
        token = undefined;
        resetters.forEach((r) => r());
        return t;
      };
      if (token) return Promise.resolve(consume());
      return new Promise((resolve) => {
        const done = () => {
          clearTimeout(timer);
          waiters.delete(done);
          resolve(consume());
        };
        const timer = setTimeout(() => {
          waiters.delete(done);
          resolve(undefined);
        }, timeoutMs);
        waiters.add(done);
      });
    },
  };
}

export const TURNSTILE_SITE_KEY = process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY;
export const captcha = createCaptchaBox(!!TURNSTILE_SITE_KEY);

/** Supabase refused because the anti-bot check is missing or failed. */
export const isCaptchaError = (message?: string) => /captcha/i.test(message ?? '');

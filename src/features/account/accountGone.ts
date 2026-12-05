/**
 * One e-mail, one account, everywhere (founder's request of 05/12/2026): when the account is deleted in another
 * browser or device, this one must forget it too. The server refuses every request of a deleted account's session
 * (HTTP 401 ACCOUNT_DELETED, public.check_request); a session ended elsewhere (deleted sign-in, signed out) ends
 * here as a SIGNED_OUT the app did not ask for. Pure rules, tested.
 */
export const ACCOUNT_DELETED = 'ACCOUNT_DELETED';

export type SessionEnd = 'deleted' | 'ended';

/** A Data API answer that says the session belongs to a deleted account. */
export function isAccountGone(status: number, body: unknown): boolean {
  if (status !== 401 && status !== 403) return false;
  const b = body as { code?: unknown; message?: unknown } | null | undefined;
  return !!b && (b.code === ACCOUNT_DELETED || (typeof b.message === 'string' && b.message.includes(ACCOUNT_DELETED)));
}

/**
 * A sign-out this device did not ask for, while it held an account: the session was ended elsewhere. Also at
 * start-up: the device holds an account but its session could not be renewed (supabase-js drops it before the app
 * listens, so the first event is INITIAL_SESSION without a session).
 */
export function endedElsewhere(event: string, hasSession: boolean, heldAccount: boolean, signingOutHere: boolean): boolean {
  if (!heldAccount || signingOutHere) return false;
  return event === 'SIGNED_OUT' || (event === 'INITIAL_SESSION' && !hasSession);
}

/** What the sign-in screen says (French key, translated on display). */
export function sessionEndNotice(kind: string | undefined): string | undefined {
  if (kind === 'deleted') return 'Ce compte a été supprimé depuis un autre appareil ou navigateur. Il a aussi été retiré de celui-ci.';
  if (kind === 'ended') return 'Vous avez été déconnecté : votre compte a été supprimé ou sa session a pris fin sur un autre appareil. Connectez-vous de nouveau.';
  return undefined;
}

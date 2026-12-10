/**
 * Links opened without an account (UX review, rule 15): a shared link to a request, a mission chat, a Pet
 * Sitter, a pet or an Owner leads to the sign-in first, then to that exact page. Pure and tested.
 */

/** Pages anyone may open without being signed in (entry, sign-up, e-mail links, visitors' search, the admin's own check). */
export function isPublicPath(path: string, adminRoute: string): boolean {
  const p = path.split('?')[0].replace(/\/+$/, '') || '/';
  if (p === '/' || p === '/intro' || p === '/welcome' || p === '/pet-sitters' || p === adminRoute) return true;
  return p.startsWith('/onboarding') || p.startsWith('/auth/');
}

/** A page to come back to after signing in: an in-app path only (never another site), never a public page. */
export function safeReturnTo(path: string | undefined, adminRoute: string): string | undefined {
  if (!path || !path.startsWith('/') || path.startsWith('//') || /[\\\s]/.test(path)) return undefined;
  return isPublicPath(path, adminRoute) ? undefined : path;
}

/**
 * What the gate does on a page without a signed-in member. A member who signs out on this device (or whose session
 * ended) is not following a link: nothing is remembered, and the next sign-in, maybe with another account, opens
 * that account's Accueil (founder's request of 08/12/2026).
 */
export function gateAction(o: { signedIn: boolean; pending: boolean; path: string; adminRoute: string; signedOutHere: boolean }): 'none' | 'signin' | 'remember' {
  if (o.signedIn || o.pending || isPublicPath(o.path, o.adminRoute)) return 'none';
  if (o.signedOutHere) return 'signin';
  return safeReturnTo(o.path, o.adminRoute) ? 'remember' : 'signin';
}

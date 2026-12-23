/**
 * The one page turn of the app (end of the intro, « Publier mon profil »). On the phone the screen's own transition
 * plays: `false`, the caller turns the page itself. pageTurn.web.ts: Liquid Glass UI's sweep (web beta).
 */
export function turnPage(_change: () => void): boolean {
  return false;
}

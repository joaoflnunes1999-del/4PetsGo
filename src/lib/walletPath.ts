/**
 * The wallet opens from the Profile on every screen size (founder's request, 07/12/2026): its own pushed screen,
 * never the hidden tab route, which sends the app back to the first tab.
 */
export function walletPath(): '/my-wallet' {
  return '/my-wallet';
}

/**
 * App errors for the admin's « Bugs » (founder's request of 31/12/2026): uncaught errors and unhandled rejections on
 * the web, uncaught errors on the iPhone, and screens that failed to render. Only the first line, the screen (without
 * ids), the build and the platform; the server removes e-mails and long numbers again and groups them. At most 10 a
 * session, never the same twice in 10 minutes (shouldReport).
 */
import { Platform } from 'react-native';

import { errorText, newErrorGate, screenOf, shouldReport } from '@/features/support/support';

import { reportClientError } from './support';

const gate = newErrorGate();
const VERSION = process.env.EXPO_PUBLIC_BUILD_ID ?? (Platform.OS === 'web' ? 'dev' : 'native');
let currentPath = '';

/** The screen shown now (set by the root layout). */
export const setErrorScreen = (path: string) => {
  currentPath = path;
};

export function captureError(e: unknown): void {
  const message = errorText(e);
  if (!shouldReport(gate, message, Date.now())) return;
  void reportClientError(message, screenOf(currentPath), VERSION, Platform.OS === 'web' ? 'web' : Platform.OS);
}

let installed = false;
/** Listens once for uncaught errors (the app's own handling is kept). */
export function installErrorCapture(): void {
  if (installed) return;
  installed = true;
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.addEventListener('error', (ev) => captureError(ev.error ?? ev.message));
    window.addEventListener('unhandledrejection', (ev) => captureError(ev.reason));
    return;
  }
  const utils = (globalThis as { ErrorUtils?: { getGlobalHandler: () => (e: unknown, fatal?: boolean) => void; setGlobalHandler: (h: (e: unknown, fatal?: boolean) => void) => void } }).ErrorUtils;
  if (!utils) return;
  const previous = utils.getGlobalHandler();
  utils.setGlobalHandler((e, fatal) => {
    captureError(e);
    previous(e, fatal);
  });
}

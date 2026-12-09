/**
 * Mission codes as QR codes (founder's request, 09/12/2026, mock-up approved): the one who gives a code shows a QR
 * code with the 6 digits below; the one who receives it scans it with the camera (or types it). The QR code holds
 * only the code, marked as ours; the server checks it exactly as a typed code. Pure and tested.
 */
import { toQR } from 'toqr';

const PREFIX = '4petsgo:code:';

/** What the QR code holds. */
export const qrPayload = (code: string) => `${PREFIX}${code}`;

/** The 6-digit code of a scanned QR code: ours only (another QR code, a link or a payment code gives nothing). */
export function codeFromQr(text: string): string | undefined {
  const m = /^4petsgo:code:(\d{6})$/.exec(text.trim());
  return m?.[1];
}

/**
 * The dark modules of a code's QR code, as horizontal runs per row ({ x, y, w }), so that a few rectangles draw it.
 * `size` is the number of modules per side.
 */
export function qrRuns(code: string): { size: number; runs: { x: number; y: number; w: number }[] } {
  const modules = toQR(qrPayload(code));
  const size = Math.round(Math.sqrt(modules.length));
  const runs: { x: number; y: number; w: number }[] = [];
  for (let y = 0; y < size; y++) {
    let x = 0;
    while (x < size) {
      if (!modules[y * size + x]) {
        x++;
        continue;
      }
      const start = x;
      while (x < size && modules[y * size + x]) x++;
      runs.push({ x: start, y, w: x - start });
    }
  }
  return { size, runs };
}

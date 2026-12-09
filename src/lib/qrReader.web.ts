import { prepareZXingModule } from 'barcode-detector';

let prepared = false;

/**
 * Web: browsers without a built-in QR reader (Safari, Firefox) use ZXing (expo-camera loads `barcode-detector`).
 * Its reader is served from our own domain (public/vendor/zxing, scripts/vendor-web.mjs), never from a CDN.
 */
export function prepareQrReader(): void {
  if (prepared) return;
  prepared = true;
  prepareZXingModule({
    overrides: { locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? `/vendor/zxing/${path}` : prefix + path) },
  });
}

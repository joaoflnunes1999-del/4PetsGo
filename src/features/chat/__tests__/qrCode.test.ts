import { codeFromQr, qrPayload, qrRuns } from '@/features/chat/qrCode';

describe('mission QR codes', () => {
  it('holds the code and reads it back', () => {
    expect(codeFromQr(qrPayload('482917'))).toBe('482917');
    expect(codeFromQr(` ${qrPayload('000123')}\n`)).toBe('000123');
  });

  it('ignores any other QR code', () => {
    for (const t of ['482917', 'https://4petsgo.com', '4petsgo:code:12345', '4petsgo:code:1234567', 'x4petsgo:code:482917', '4petsgo:code:48291a']) {
      expect(codeFromQr(t)).toBeUndefined();
    }
  });

  it('draws a square QR code with its three finder patterns', () => {
    const { size, runs } = qrRuns('482917');
    expect(size).toBeGreaterThanOrEqual(21);
    // Each finder pattern starts with a run of 7 dark modules on its first row.
    const top = runs.filter((r) => r.y === 0 && r.w === 7).map((r) => r.x);
    expect(top).toEqual([0, size - 7]);
    expect(runs.some((r) => r.y === size - 7 && r.x === 0 && r.w === 7)).toBe(true);
    expect(runs.every((r) => r.x >= 0 && r.x + r.w <= size && r.y < size)).toBe(true);
  });
});

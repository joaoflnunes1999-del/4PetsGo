import { createCaptchaBox, isCaptchaError } from '../captcha';

describe('captcha token box', () => {
  it('gives nothing when captcha is off', async () => {
    const box = createCaptchaBox(false);
    box.setToken('x');
    await expect(box.take()).resolves.toBeUndefined();
  });

  it('uses a token once, then asks the widget for a new one', async () => {
    const box = createCaptchaBox(true);
    const reset = jest.fn();
    box.onReset(reset);
    box.setToken('t1');
    await expect(box.take()).resolves.toBe('t1');
    expect(reset).toHaveBeenCalledTimes(1);
    // Next call waits for the next solved challenge.
    const next = box.take();
    box.setToken('t2');
    await expect(next).resolves.toBe('t2');
  });

  it('gives up after the timeout', async () => {
    jest.useFakeTimers();
    const box = createCaptchaBox(true);
    const p = box.take(1000);
    jest.advanceTimersByTime(1000);
    await expect(p).resolves.toBeUndefined();
    jest.useRealTimers();
  });

  it('stops waiting when the widget cannot load', async () => {
    const box = createCaptchaBox(true);
    const p = box.take();
    box.setUnavailable();
    await expect(p).resolves.toBeUndefined();
    await expect(box.take()).resolves.toBeUndefined();
  });

  it('recognises a captcha refusal from Supabase', () => {
    expect(isCaptchaError('captcha protection: request disallowed (no captcha response)')).toBe(true);
    expect(isCaptchaError('Invalid login credentials')).toBe(false);
  });
});

// Every e-mail 4PetsGo sends itself goes through Resend from no-reply@4petsgo.com (server only: the key lives in the
// Edge Functions' secrets). Returns Resend's id of the e-mail.
import { secret } from './guard.ts';

export type Mail = { subject: string; html: string; text: string };

export async function sendMail(to: string, mail: Mail, idempotencyKey?: string): Promise<string | null> {
  const headers: Record<string, string> = { Authorization: `Bearer ${secret('RESEND_API_KEY')}`, 'Content-Type': 'application/json' };
  // Resend sends an e-mail only once per key (24 h): a retried webhook never doubles it.
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers,
    body: JSON.stringify({ from: '4PetsGo <no-reply@4petsgo.com>', to: [to], subject: mail.subject, html: mail.html, text: mail.text }),
  });
  if (!res.ok) throw new Error(`RESEND_${res.status}: ${(await res.text()).slice(0, 300)}`);
  return ((await res.json()) as { id?: string }).id ?? null;
}

/**
 * The e-mail telling a member that the support answered their ticket (founder's request of 31/12/2026, mock-up
 * approved): the ticket's number and kind, never the reply itself (it is read in the app only), in the member's
 * language (7 languages). Pure: subject, HTML (tables and inline styles) and plain text.
 */

import type { EmailLang } from './lang.ts';

const SITE = 'https://4petsgo.com';
export type SupportKind = 'bug' | 'payment' | 'mission' | 'member' | 'other';

type Copy = {
  subject: string; // {n}
  title: string;
  hello: string; // {name}
  helloBare: string;
  body: string; // {n} {kind}
  cta: string;
  footer: string;
  kinds: Record<SupportKind, string>;
};

const COPY: Record<EmailLang, Copy> = {
  fr: {
    subject: 'Une réponse du support 4PetsGo vous attend · ticket n° {n}',
    title: 'Une réponse du support vous attend',
    hello: 'Bonjour {name},',
    helloBare: 'Bonjour,',
    body: 'L’équipe 4PetsGo a répondu à votre signalement n° {n} ({kind}). Pour des raisons de confidentialité, la réponse se lit uniquement dans l’app.',
    cta: 'Lire la réponse',
    footer: 'Vous recevez cet e-mail parce que vous avez envoyé un signalement depuis l’app 4PetsGo.',
    kinds: { bug: 'Bug', payment: 'Paiement', mission: 'Mission', member: 'Comportement d’un membre', other: 'Autre' },
  },
  pt: {
    subject: 'Uma resposta do suporte 4PetsGo espera por si · pedido n.º {n}',
    title: 'Uma resposta do suporte espera por si',
    hello: 'Olá {name},',
    helloBare: 'Olá,',
    body: 'A equipa 4PetsGo respondeu ao seu pedido n.º {n} ({kind}). Por razões de confidencialidade, a resposta só pode ser lida na app.',
    cta: 'Ler a resposta',
    footer: 'Recebe este e-mail porque enviou um pedido de apoio a partir da app 4PetsGo.',
    kinds: { bug: 'Erro', payment: 'Pagamento', mission: 'Missão', member: 'Comportamento de um membro', other: 'Outro' },
  },
  en: {
    subject: 'A reply from 4PetsGo support is waiting for you · ticket no. {n}',
    title: 'A reply from support is waiting for you',
    hello: 'Hello {name},',
    helloBare: 'Hello,',
    body: 'The 4PetsGo team has replied to your report no. {n} ({kind}). For privacy reasons, the reply can only be read in the app.',
    cta: 'Read the reply',
    footer: 'You are receiving this e-mail because you sent a report from the 4PetsGo app.',
    kinds: { bug: 'Bug', payment: 'Payment', mission: 'Mission', member: 'A member’s behaviour', other: 'Other' },
  },
  es: {
    subject: 'Una respuesta del soporte de 4PetsGo le espera · ticket n.º {n}',
    title: 'Una respuesta del soporte le espera',
    hello: 'Hola {name}:',
    helloBare: 'Hola:',
    body: 'El equipo de 4PetsGo ha respondido a su reporte n.º {n} ({kind}). Por motivos de confidencialidad, la respuesta solo se puede leer en la app.',
    cta: 'Leer la respuesta',
    footer: 'Recibe este correo porque envió un reporte desde la app 4PetsGo.',
    kinds: { bug: 'Error', payment: 'Pago', mission: 'Misión', member: 'Comportamiento de un miembro', other: 'Otro' },
  },
  de: {
    subject: 'Eine Antwort des 4PetsGo-Supports wartet auf Sie · Ticket Nr. {n}',
    title: 'Eine Antwort des Supports wartet auf Sie',
    hello: 'Hallo {name},',
    helloBare: 'Hallo,',
    body: 'Das 4PetsGo-Team hat auf Ihre Meldung Nr. {n} ({kind}) geantwortet. Aus Datenschutzgründen kann die Antwort nur in der App gelesen werden.',
    cta: 'Antwort lesen',
    footer: 'Sie erhalten diese E-Mail, weil Sie in der 4PetsGo-App eine Meldung gesendet haben.',
    kinds: { bug: 'Fehler', payment: 'Zahlung', mission: 'Auftrag', member: 'Verhalten eines Mitglieds', other: 'Sonstiges' },
  },
  it: {
    subject: 'Una risposta del supporto 4PetsGo La aspetta · ticket n. {n}',
    title: 'Una risposta del supporto La aspetta',
    hello: 'Buongiorno {name},',
    helloBare: 'Buongiorno,',
    body: 'Il team 4PetsGo ha risposto alla Sua segnalazione n. {n} ({kind}). Per motivi di riservatezza, la risposta si legge solo nell’app.',
    cta: 'Leggi la risposta',
    footer: 'Riceve questa e-mail perché ha inviato una segnalazione dall’app 4PetsGo.',
    kinds: { bug: 'Bug', payment: 'Pagamento', mission: 'Missione', member: 'Comportamento di un membro', other: 'Altro' },
  },
  nl: {
    subject: 'Er wacht een antwoord van de 4PetsGo-support op u · ticket nr. {n}',
    title: 'Er wacht een antwoord van de support op u',
    hello: 'Hallo {name},',
    helloBare: 'Hallo,',
    body: 'Het 4PetsGo-team heeft uw melding nr. {n} ({kind}) beantwoord. Om privacyredenen is het antwoord alleen in de app te lezen.',
    cta: 'Antwoord lezen',
    footer: 'U ontvangt deze e-mail omdat u een melding hebt verstuurd vanuit de 4PetsGo-app.',
    kinds: { bug: 'Fout', payment: 'Betaling', mission: 'Opdracht', member: 'Gedrag van een lid', other: 'Overig' },
  },
};

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export type SupportEmailInput = { lang: EmailLang; firstName: string; number: number; kind: SupportKind; ticketId: string };

export function supportReplyEmail({ lang, firstName, number, kind, ticketId }: SupportEmailInput): { subject: string; html: string; text: string } {
  const c = COPY[lang];
  const name = firstName.trim();
  const hello = name ? c.hello.replace('{name}', name) : c.helloBare;
  const body = c.body.replace('{n}', String(number)).replace('{kind}', c.kinds[kind] ?? c.kinds.other);
  const link = `${SITE}/support/${encodeURIComponent(ticketId)}?lang=${lang}`;
  const subject = c.subject.replace('{n}', String(number));
  const html = `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light only">
<title>${esc(subject)}</title>
</head>
<body style="margin:0;padding:0;background:#F7F4ED;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(body)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F7F4ED;padding:24px 12px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #E9DFD2;border-radius:20px">
  <tr><td style="padding:28px 32px 0"><img src="${SITE}/img/email/logo.png" width="120" alt="4PetsGo" style="display:block;width:120px;height:auto;border:0"></td></tr>
  <tr><td style="padding:16px 32px 0">
    <h1 style="margin:0 0 12px;font-size:22px;line-height:28px;color:#6B3A1E;font-weight:800">${esc(c.title)}</h1>
    <p style="margin:0 0 12px;font-size:15px;line-height:22px;color:#46382F">${esc(hello)}</p>
    <p style="margin:0 0 12px;font-size:15px;line-height:22px;color:#46382F">${esc(body)}</p>
  </td></tr>
  <tr><td style="padding:8px 32px 8px">
    <a href="${link}" style="display:inline-block;background:#B94C2E;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;border-radius:14px;padding:14px 22px">${esc(c.cta)}</a>
  </td></tr>
  <tr><td style="padding:12px 32px 28px">
    <p style="margin:0;font-size:12px;line-height:18px;color:#76655A">${esc(c.footer)}</p>
  </td></tr>
</table>
<p style="margin:18px 0 0;font-size:12px;line-height:18px;color:#76655A"><a href="${SITE}" style="color:#B94C2E;text-decoration:none">4petsgo.com</a></p>
</td></tr>
</table>
</body>
</html>`;
  const text = [c.title, '', hello, '', body, '', `${c.cta}: ${link}`, '', c.footer].join('\n');
  return { subject, html, text };
}

/**
 * The account e-mails (confirmation, new password, sign-in link, change of address, invitation, code), sent by
 * 4PetsGo itself instead of Supabase's plain English template (founder's report, 06/12/2026: the confirmation e-mail
 * went to spam). What helps the inbox: the member's language, a real design, a plain-text version, and every link on
 * our own domain 4petsgo.com (the Supabase address in the link did not match the sender). Pure and tested.
 */

export type AuthLang = 'fr' | 'pt' | 'en' | 'es' | 'de' | 'it' | 'nl';
export const AUTH_LANGS: AuthLang[] = ['fr', 'pt', 'en', 'es', 'de', 'it', 'nl'];
export type AuthAction = 'signup' | 'recovery' | 'magiclink' | 'email_change' | 'invite' | 'reauthentication';

const SITE = 'https://4petsgo.com';
/** Where a link may lead: our domains and the iPhone app. Anything else falls back to 4petsgo.com. */
const ALLOWED_ORIGINS = ['https://4petsgo.com', 'https://4petsgo.app', 'https://app.4petsgo.com', 'fourpetsgo://'];

type Text = { subject: string; title: string; intro: string; button: string; note: string };
type Copy = Record<AuthAction, Text> & { hello: string; helloNoName: string; fallback: string; ignore: string; footer: string };

const COPY: Record<AuthLang, Copy> = {
  fr: {
    hello: 'Bonjour {name},',
    helloNoName: 'Bonjour,',
    signup: { subject: 'Confirmez votre adresse e-mail · 4PetsGo', title: 'Bienvenue sur 4PetsGo !', intro: 'Il ne reste qu’une étape : confirmez votre adresse e-mail pour activer votre compte.', button: 'Confirmer mon adresse', note: 'Ce lien est valable 24 heures.' },
    recovery: { subject: 'Votre nouveau mot de passe · 4PetsGo', title: 'Choisissez un nouveau mot de passe', intro: 'Vous avez demandé à changer le mot de passe de votre compte 4PetsGo.', button: 'Choisir un nouveau mot de passe', note: 'Ce lien est valable 1 heure.' },
    magiclink: { subject: 'Votre lien de connexion · 4PetsGo', title: 'Connexion à 4PetsGo', intro: 'Touchez le bouton ci-dessous pour vous connecter.', button: 'Me connecter', note: 'Ce lien est valable 1 heure.' },
    email_change: { subject: 'Confirmez votre nouvelle adresse · 4PetsGo', title: 'Confirmez le changement d’adresse', intro: 'Confirmez cette adresse e-mail pour votre compte 4PetsGo.', button: 'Confirmer cette adresse', note: 'Ce lien est valable 24 heures.' },
    invite: { subject: 'Vous êtes invité sur 4PetsGo', title: 'Rejoignez 4PetsGo', intro: 'Vous avez été invité à créer votre compte 4PetsGo.', button: 'Créer mon compte', note: 'Ce lien est valable 24 heures.' },
    reauthentication: { subject: 'Votre code de vérification · 4PetsGo', title: 'Votre code de vérification', intro: 'Saisissez ce code dans 4PetsGo pour continuer.', button: '', note: 'Ce code est valable 10 minutes.' },
    fallback: 'Le bouton ne marche pas ? Copiez ce lien dans votre navigateur :',
    ignore: 'Si vous n’êtes pas à l’origine de cette demande, ignorez simplement cet e-mail.',
    footer: 'Vous recevez cet e-mail à propos de votre compte 4PetsGo.',
  },
  pt: {
    hello: 'Olá {name},',
    helloNoName: 'Olá,',
    signup: { subject: 'Confirme o seu endereço de e-mail · 4PetsGo', title: 'Bem-vindo à 4PetsGo!', intro: 'Falta só um passo: confirme o seu endereço de e-mail para ativar a sua conta.', button: 'Confirmar o meu endereço', note: 'Este link é válido durante 24 horas.' },
    recovery: { subject: 'A sua nova palavra-passe · 4PetsGo', title: 'Escolha uma nova palavra-passe', intro: 'Pediu para alterar a palavra-passe da sua conta 4PetsGo.', button: 'Escolher uma nova palavra-passe', note: 'Este link é válido durante 1 hora.' },
    magiclink: { subject: 'O seu link de acesso · 4PetsGo', title: 'Entrar na 4PetsGo', intro: 'Toque no botão abaixo para entrar.', button: 'Entrar', note: 'Este link é válido durante 1 hora.' },
    email_change: { subject: 'Confirme o seu novo endereço · 4PetsGo', title: 'Confirme a mudança de endereço', intro: 'Confirme este endereço de e-mail para a sua conta 4PetsGo.', button: 'Confirmar este endereço', note: 'Este link é válido durante 24 horas.' },
    invite: { subject: 'Foi convidado para a 4PetsGo', title: 'Junte-se à 4PetsGo', intro: 'Foi convidado a criar a sua conta 4PetsGo.', button: 'Criar a minha conta', note: 'Este link é válido durante 24 horas.' },
    reauthentication: { subject: 'O seu código de verificação · 4PetsGo', title: 'O seu código de verificação', intro: 'Introduza este código na 4PetsGo para continuar.', button: '', note: 'Este código é válido durante 10 minutos.' },
    fallback: 'O botão não funciona? Copie este link para o seu navegador:',
    ignore: 'Se não fez este pedido, pode simplesmente ignorar este e-mail.',
    footer: 'Recebe este e-mail sobre a sua conta 4PetsGo.',
  },
  en: {
    hello: 'Hello {name},',
    helloNoName: 'Hello,',
    signup: { subject: 'Confirm your e-mail address · 4PetsGo', title: 'Welcome to 4PetsGo!', intro: 'Just one step left: confirm your e-mail address to activate your account.', button: 'Confirm my address', note: 'This link is valid for 24 hours.' },
    recovery: { subject: 'Your new password · 4PetsGo', title: 'Choose a new password', intro: 'You asked to change the password of your 4PetsGo account.', button: 'Choose a new password', note: 'This link is valid for 1 hour.' },
    magiclink: { subject: 'Your sign-in link · 4PetsGo', title: 'Sign in to 4PetsGo', intro: 'Tap the button below to sign in.', button: 'Sign me in', note: 'This link is valid for 1 hour.' },
    email_change: { subject: 'Confirm your new address · 4PetsGo', title: 'Confirm your new address', intro: 'Confirm this e-mail address for your 4PetsGo account.', button: 'Confirm this address', note: 'This link is valid for 24 hours.' },
    invite: { subject: 'You are invited to 4PetsGo', title: 'Join 4PetsGo', intro: 'You have been invited to create your 4PetsGo account.', button: 'Create my account', note: 'This link is valid for 24 hours.' },
    reauthentication: { subject: 'Your verification code · 4PetsGo', title: 'Your verification code', intro: 'Enter this code in 4PetsGo to continue.', button: '', note: 'This code is valid for 10 minutes.' },
    fallback: 'Button not working? Copy this link into your browser:',
    ignore: 'If you did not ask for this, simply ignore this e-mail.',
    footer: 'You are receiving this e-mail about your 4PetsGo account.',
  },
  es: {
    hello: 'Hola, {name}:',
    helloNoName: 'Hola:',
    signup: { subject: 'Confirme su dirección de correo · 4PetsGo', title: '¡Bienvenido a 4PetsGo!', intro: 'Solo queda un paso: confirme su dirección de correo para activar su cuenta.', button: 'Confirmar mi dirección', note: 'Este enlace es válido durante 24 horas.' },
    recovery: { subject: 'Su nueva contraseña · 4PetsGo', title: 'Elija una nueva contraseña', intro: 'Ha pedido cambiar la contraseña de su cuenta de 4PetsGo.', button: 'Elegir una nueva contraseña', note: 'Este enlace es válido durante 1 hora.' },
    magiclink: { subject: 'Su enlace de acceso · 4PetsGo', title: 'Acceder a 4PetsGo', intro: 'Pulse el botón de abajo para acceder.', button: 'Acceder', note: 'Este enlace es válido durante 1 hora.' },
    email_change: { subject: 'Confirme su nueva dirección · 4PetsGo', title: 'Confirme el cambio de dirección', intro: 'Confirme esta dirección de correo para su cuenta de 4PetsGo.', button: 'Confirmar esta dirección', note: 'Este enlace es válido durante 24 horas.' },
    invite: { subject: 'Le han invitado a 4PetsGo', title: 'Únase a 4PetsGo', intro: 'Le han invitado a crear su cuenta de 4PetsGo.', button: 'Crear mi cuenta', note: 'Este enlace es válido durante 24 horas.' },
    reauthentication: { subject: 'Su código de verificación · 4PetsGo', title: 'Su código de verificación', intro: 'Introduzca este código en 4PetsGo para continuar.', button: '', note: 'Este código es válido durante 10 minutos.' },
    fallback: '¿El botón no funciona? Copie este enlace en su navegador:',
    ignore: 'Si no ha hecho esta solicitud, simplemente ignore este correo.',
    footer: 'Recibe este correo sobre su cuenta de 4PetsGo.',
  },
  de: {
    hello: 'Hallo {name},',
    helloNoName: 'Hallo,',
    signup: { subject: 'Bestätigen Sie Ihre E-Mail-Adresse · 4PetsGo', title: 'Willkommen bei 4PetsGo!', intro: 'Nur noch ein Schritt: Bestätigen Sie Ihre E-Mail-Adresse, um Ihr Konto zu aktivieren.', button: 'Adresse bestätigen', note: 'Dieser Link ist 24 Stunden gültig.' },
    recovery: { subject: 'Ihr neues Passwort · 4PetsGo', title: 'Wählen Sie ein neues Passwort', intro: 'Sie möchten das Passwort Ihres 4PetsGo-Kontos ändern.', button: 'Neues Passwort wählen', note: 'Dieser Link ist 1 Stunde gültig.' },
    magiclink: { subject: 'Ihr Anmeldelink · 4PetsGo', title: 'Bei 4PetsGo anmelden', intro: 'Tippen Sie auf die Schaltfläche, um sich anzumelden.', button: 'Anmelden', note: 'Dieser Link ist 1 Stunde gültig.' },
    email_change: { subject: 'Bestätigen Sie Ihre neue Adresse · 4PetsGo', title: 'Neue Adresse bestätigen', intro: 'Bestätigen Sie diese E-Mail-Adresse für Ihr 4PetsGo-Konto.', button: 'Diese Adresse bestätigen', note: 'Dieser Link ist 24 Stunden gültig.' },
    invite: { subject: 'Sie sind zu 4PetsGo eingeladen', title: 'Willkommen bei 4PetsGo', intro: 'Sie wurden eingeladen, Ihr 4PetsGo-Konto zu erstellen.', button: 'Konto erstellen', note: 'Dieser Link ist 24 Stunden gültig.' },
    reauthentication: { subject: 'Ihr Bestätigungscode · 4PetsGo', title: 'Ihr Bestätigungscode', intro: 'Geben Sie diesen Code in 4PetsGo ein, um fortzufahren.', button: '', note: 'Dieser Code ist 10 Minuten gültig.' },
    fallback: 'Die Schaltfläche funktioniert nicht? Kopieren Sie diesen Link in Ihren Browser:',
    ignore: 'Wenn Sie das nicht angefordert haben, ignorieren Sie diese E-Mail einfach.',
    footer: 'Sie erhalten diese E-Mail zu Ihrem 4PetsGo-Konto.',
  },
  it: {
    hello: 'Buongiorno {name},',
    helloNoName: 'Buongiorno,',
    signup: { subject: 'Confermi il Suo indirizzo e-mail · 4PetsGo', title: 'Benvenuto su 4PetsGo!', intro: 'Manca solo un passo: confermi il Suo indirizzo e-mail per attivare l’account.', button: 'Conferma il mio indirizzo', note: 'Questo link è valido 24 ore.' },
    recovery: { subject: 'La Sua nuova password · 4PetsGo', title: 'Scelga una nuova password', intro: 'Ha chiesto di cambiare la password del Suo account 4PetsGo.', button: 'Scegli una nuova password', note: 'Questo link è valido 1 ora.' },
    magiclink: { subject: 'Il Suo link di accesso · 4PetsGo', title: 'Accedi a 4PetsGo', intro: 'Tocchi il pulsante qui sotto per accedere.', button: 'Accedi', note: 'Questo link è valido 1 ora.' },
    email_change: { subject: 'Confermi il nuovo indirizzo · 4PetsGo', title: 'Confermi il cambio di indirizzo', intro: 'Confermi questo indirizzo e-mail per il Suo account 4PetsGo.', button: 'Conferma questo indirizzo', note: 'Questo link è valido 24 ore.' },
    invite: { subject: 'È stato invitato su 4PetsGo', title: 'Si unisca a 4PetsGo', intro: 'È stato invitato a creare il Suo account 4PetsGo.', button: 'Crea il mio account', note: 'Questo link è valido 24 ore.' },
    reauthentication: { subject: 'Il Suo codice di verifica · 4PetsGo', title: 'Il Suo codice di verifica', intro: 'Inserisca questo codice in 4PetsGo per continuare.', button: '', note: 'Questo codice è valido 10 minuti.' },
    fallback: 'Il pulsante non funziona? Copi questo link nel browser:',
    ignore: 'Se non ha fatto Lei questa richiesta, ignori semplicemente questa e-mail.',
    footer: 'Riceve questa e-mail riguardo al Suo account 4PetsGo.',
  },
  nl: {
    hello: 'Hallo {name},',
    helloNoName: 'Hallo,',
    signup: { subject: 'Bevestig uw e-mailadres · 4PetsGo', title: 'Welkom bij 4PetsGo!', intro: 'Nog één stap: bevestig uw e-mailadres om uw account te activeren.', button: 'Mijn adres bevestigen', note: 'Deze link is 24 uur geldig.' },
    recovery: { subject: 'Uw nieuwe wachtwoord · 4PetsGo', title: 'Kies een nieuw wachtwoord', intro: 'U hebt gevraagd het wachtwoord van uw 4PetsGo-account te wijzigen.', button: 'Nieuw wachtwoord kiezen', note: 'Deze link is 1 uur geldig.' },
    magiclink: { subject: 'Uw inloglink · 4PetsGo', title: 'Inloggen bij 4PetsGo', intro: 'Tik op de knop hieronder om in te loggen.', button: 'Inloggen', note: 'Deze link is 1 uur geldig.' },
    email_change: { subject: 'Bevestig uw nieuwe adres · 4PetsGo', title: 'Bevestig de adreswijziging', intro: 'Bevestig dit e-mailadres voor uw 4PetsGo-account.', button: 'Dit adres bevestigen', note: 'Deze link is 24 uur geldig.' },
    invite: { subject: 'U bent uitgenodigd voor 4PetsGo', title: 'Word lid van 4PetsGo', intro: 'U bent uitgenodigd om uw 4PetsGo-account aan te maken.', button: 'Mijn account aanmaken', note: 'Deze link is 24 uur geldig.' },
    reauthentication: { subject: 'Uw verificatiecode · 4PetsGo', title: 'Uw verificatiecode', intro: 'Voer deze code in 4PetsGo in om verder te gaan.', button: '', note: 'Deze code is 10 minuten geldig.' },
    fallback: 'Werkt de knop niet? Kopieer deze link in uw browser:',
    ignore: 'Hebt u dit niet aangevraagd? Negeer deze e-mail dan gewoon.',
    footer: 'U ontvangt deze e-mail over uw 4PetsGo-account.',
  },
};

const COUNTRY_LANG: Record<string, AuthLang> = { PT: 'pt', ES: 'es', DE: 'de', AT: 'de', IT: 'it', NL: 'nl', BE: 'nl', GB: 'en', IE: 'en', MT: 'en' };

/** The member's language: the app's (profile, then the sign-up), else their country's, else French. */
export function authLang(...candidates: (string | null | undefined)[]): AuthLang {
  for (const c of candidates) {
    if (!c) continue;
    const l = c.toLowerCase().slice(0, 2) as AuthLang;
    if (AUTH_LANGS.includes(l)) return l;
    if (COUNTRY_LANG[c.toUpperCase()]) return COUNTRY_LANG[c.toUpperCase()];
  }
  return 'fr';
}

/** The origin a link goes back to: the one the app asked for if it is ours, else 4petsgo.com. */
export function linkOrigin(redirectTo: string | null | undefined): string {
  const r = (redirectTo ?? '').trim();
  if (r.startsWith('fourpetsgo://')) return 'fourpetsgo:/';
  return ALLOWED_ORIGINS.find((o) => o.startsWith('https://') && (r === o || r.startsWith(`${o}/`) || r.startsWith(`${o}?`))) ?? SITE;
}

/**
 * The link of the e-mail, on our domain: the app turns the token into a session itself (`verifyOtp`), so the link
 * works in any browser (the Hotmail case of 03/12/2026: the e-mail app opens its own browser).
 */
export function authLink(action: AuthAction, tokenHash: string, redirectTo?: string | null): string {
  const page = action === 'recovery' ? 'auth/reset' : 'auth/callback';
  const type = action === 'email_change' ? 'email_change' : action;
  return `${linkOrigin(redirectTo)}/${page}?token_hash=${encodeURIComponent(tokenHash)}&type=${type}`;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export type AuthEmailInput = { action: AuthAction; lang: AuthLang; firstName?: string | null; link?: string; code?: string };

export function authEmail({ action, lang, firstName, link, code }: AuthEmailInput): { subject: string; html: string; text: string } {
  const c = COPY[lang];
  const t = c[action];
  const name = (firstName ?? '').trim().slice(0, 40);
  const hello = name ? c.hello.replace('{name}', name) : c.helloNoName;
  const action_ = link
    ? `<tr><td align="center" style="padding:26px 32px 6px">
    <a href="${esc(link)}" style="display:inline-block;background:#24573A;background-image:linear-gradient(135deg,#3A7A52,#24573A 55%,#1A4029);color:#ffffff;text-decoration:none;font-weight:700;font-size:16px;border-radius:14px;padding:15px 30px">${esc(t.button)}</a>
  </td></tr>
  <tr><td align="center" style="padding:6px 32px 0"><p style="margin:0;font-size:13px;line-height:19px;color:#5E6B62">${esc(t.note)}</p></td></tr>
  <tr><td style="padding:22px 32px 0">
    <p style="margin:0;font-size:12px;line-height:18px;color:#7A867E">${esc(c.fallback)}<br><a href="${esc(link)}" style="color:#24573A;word-break:break-all">${esc(link)}</a></p>
  </td></tr>`
    : `<tr><td align="center" style="padding:24px 32px 0">
    <div style="display:inline-block;background:#F6FAF3;border:1px solid #E3E8E1;border-radius:16px;padding:14px 26px;font-size:32px;letter-spacing:8px;font-weight:800;color:#12301F;font-family:'SF Mono',Menlo,Consolas,monospace">${esc(code ?? '')}</div>
    <p style="margin:10px 0 0;font-size:13px;line-height:19px;color:#5E6B62">${esc(t.note)}</p>
  </td></tr>`;
  const html = `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light only">
<title>${esc(t.subject)}</title>
</head>
<body style="margin:0;padding:0;background:#EEF4EA;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(t.intro)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#EEF4EA;padding:24px 12px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:24px;overflow:hidden;box-shadow:0 12px 32px rgba(18,48,31,0.10)">
  <tr><td align="center" style="background:linear-gradient(180deg,#E4F3DE 0%,#CFE7C6 100%);background-color:#DCEFD5;padding:26px 24px">
    <img src="${SITE}/img/email/logo.png" width="112" alt="4PetsGo" style="display:block;width:112px;height:auto;border:0">
  </td></tr>
  <tr><td style="padding:28px 32px 0">
    <h1 style="margin:0 0 14px;font-size:24px;line-height:30px;color:#12301F;font-weight:800">${esc(t.title)}</h1>
    <p style="margin:0 0 8px;font-size:16px;line-height:24px;color:#33463A">${esc(hello)}</p>
    <p style="margin:0;font-size:16px;line-height:24px;color:#33463A">${esc(t.intro)}</p>
  </td></tr>
  ${action_}
  <tr><td style="padding:22px 32px 28px">
    <p style="margin:0;padding-top:16px;border-top:1px solid #E3E8E1;font-size:13px;line-height:19px;color:#5E6B62">${esc(c.ignore)}</p>
  </td></tr>
</table>
<p style="margin:18px 0 0;font-size:12px;line-height:18px;color:#7A867E;max-width:480px">${esc(c.footer)}<br>4PetsGo · <a href="${SITE}" style="color:#24573A;text-decoration:none">4petsgo.com</a></p>
</td></tr>
</table>
</body>
</html>`;
  const text = [t.title, '', hello, t.intro, '', link ? `${t.button}: ${link}` : code ?? '', t.note, '', c.ignore, '', c.footer, '4PetsGo · 4petsgo.com'].join('\n');
  return { subject: t.subject, html, text };
}

// ---- Signature of Supabase's hook (Standard Webhooks: HMAC-SHA256 of "id.timestamp.body") ----------------------
const b64 = (bytes: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const unb64 = (s: string) => Uint8Array.from(atob(s), (ch) => ch.charCodeAt(0));

/** The keys of the hook's secret, however it was pasted: « v1,whsec_… », « whsec_… » or the bare key, in quotes or
 * with spaces, several separated by « | » or spaces (rotation). */
export function hookKeys(secretValue: string): string[] {
  return secretValue
    .replace(/["'\s]+/g, ' ')
    .split(/[ |]+/)
    .map((k) => k.replace(/^v1,/, '').replace(/^whsec_/, ''))
    .filter((k) => k.length >= 16);
}

/** Why a signature was refused, for the logs (never the secret). */
export type HookCheck = 'ok' | 'missing_headers' | 'too_old' | 'no_key' | 'mismatch';

/**
 * 'ok' when the request was signed with one of the hook's secrets ("v1,whsec_…" from Supabase › Authentication ›
 * Hooks) less than 5 minutes ago. Anyone else calling the function is refused.
 */
export async function checkHook(secretValue: string, headers: Headers, body: string, now = Date.now()): Promise<HookCheck> {
  const id = headers.get('webhook-id');
  const ts = headers.get('webhook-timestamp');
  const sigs = headers.get('webhook-signature');
  if (!id || !ts || !sigs) return 'missing_headers';
  if (Math.abs(now / 1000 - Number(ts)) > 300) return 'too_old';
  const keys = hookKeys(secretValue);
  if (!keys.length) return 'no_key';
  const given = sigs.split(' ').map((s) => s.split(',')[1] ?? '');
  for (const k of keys) {
    let raw: Uint8Array;
    try {
      raw = unb64(k);
    } catch {
      continue;
    }
    const key = await crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const expected = b64(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${id}.${ts}.${body}`)));
    const same = given.some((v) => {
      if (v.length !== expected.length) return false;
      let diff = 0;
      for (let i = 0; i < v.length; i++) diff |= v.charCodeAt(i) ^ expected.charCodeAt(i);
      return diff === 0;
    });
    if (same) return 'ok';
  }
  return 'mismatch';
}

export const verifyHook = async (secretValue: string, headers: Headers, body: string, now = Date.now()) =>
  (await checkHook(secretValue, headers, body, now)) === 'ok';

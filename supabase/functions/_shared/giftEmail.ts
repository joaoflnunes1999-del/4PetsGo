/**
 * The « congratulations » e-mail of a membership given by the admin (founder's request, 06/12/2026): Owner Club for
 * an Owner, 4PetsGo Pro for a Pet Sitter, in the language the member uses in the app (7 languages). Pure: builds the
 * subject, the HTML (tables and inline styles, the only layout every mail client reads) and a plain-text version.
 * Images are served by 4petsgo.com (`site/img/email/`).
 */

export type GiftKind = 'club' | 'pro';
export type GiftLang = 'fr' | 'pt' | 'en' | 'es' | 'de' | 'it' | 'nl';
export const GIFT_LANGS: GiftLang[] = ['fr', 'pt', 'en', 'es', 'de', 'it', 'nl'];
export const GIFT_MONTHS = [1, 3, 6, 9, 12] as const;

const SITE = 'https://4petsgo.com';
const LOCALE: Record<GiftLang, string> = { fr: 'fr-FR', pt: 'pt-PT', en: 'en-GB', es: 'es-ES', de: 'de-DE', it: 'it-IT', nl: 'nl-NL' };

type Copy = {
  subject: Record<GiftKind, string>;
  hello: string; // {name}
  official: Record<GiftKind, string>;
  gift: string; // {duration}
  until: string; // {date}
  months: (n: number) => string;
  perksTitle: string;
  perks: Record<GiftKind, string[]>;
  cta: string;
  noCard: string;
  footer: string;
};

const COPY: Record<GiftLang, Copy> = {
  fr: {
    subject: { club: 'Bienvenue dans l’Owner Club', pro: 'Bienvenue dans 4PetsGo Pro' },
    hello: 'Félicitations {name} !',
    official: { club: 'Vous faites désormais officiellement partie de l’Owner Club.', pro: 'Vous faites désormais officiellement partie de 4PetsGo Pro.' },
    gift: 'Offert par 4PetsGo pour {duration}',
    until: 'Actif jusqu’au {date}',
    months: (n) => (n === 12 ? '1 an' : `${n} mois`),
    perksTitle: 'Ce qui vous attend',
    perks: {
      club: ['L’agenda de tous les Pet Sitters pour planifier vos vacances', 'Des frais de service de 1 % au lieu de 5 %', 'Vos demandes en priorité, avec la couronne', 'Des alertes quand vos favoris se libèrent'],
      pro: ['0 % de commission sur toutes vos missions', 'Vos statistiques complètes et la demande dans votre zone', 'L’Agenda Pro : plusieurs visites et promenades par jour', 'Le badge Pro et plus de visibilité dans la recherche'],
    },
    cta: 'Ouvrir 4PetsGo',
    noCard: 'Aucune carte bancaire, aucun prélèvement : votre abonnement s’arrête tout seul à la fin de la période.',
    footer: 'Vous recevez cet e-mail parce que vous avez un compte 4PetsGo.',
  },
  pt: {
    subject: { club: 'Bem-vindo ao Owner Club', pro: 'Bem-vindo ao 4PetsGo Pro' },
    hello: 'Parabéns, {name}!',
    official: { club: 'Faz agora oficialmente parte do Owner Club.', pro: 'Faz agora oficialmente parte do 4PetsGo Pro.' },
    gift: 'Oferecido pela 4PetsGo durante {duration}',
    until: 'Ativo até {date}',
    months: (n) => (n === 12 ? '1 ano' : n === 1 ? '1 mês' : `${n} meses`),
    perksTitle: 'O que o espera',
    perks: {
      club: ['A agenda de todos os Pet Sitters para planear as suas férias', 'Taxa de serviço de 1 % em vez de 5 %', 'Os seus pedidos com prioridade, com a coroa', 'Alertas quando os seus favoritos ficam livres'],
      pro: ['0 % de comissão em todas as suas missões', 'Estatísticas completas e a procura na sua zona', 'A Agenda Pro: várias visitas e passeios por dia', 'O selo Pro e mais visibilidade na pesquisa'],
    },
    cta: 'Abrir a 4PetsGo',
    noCard: 'Sem cartão bancário, sem cobrança: a sua subscrição termina sozinha no fim do período.',
    footer: 'Recebe este e-mail porque tem uma conta 4PetsGo.',
  },
  en: {
    subject: { club: 'Welcome to the Owner Club', pro: 'Welcome to 4PetsGo Pro' },
    hello: 'Congratulations, {name}!',
    official: { club: 'You are now officially part of the Owner Club.', pro: 'You are now officially part of 4PetsGo Pro.' },
    gift: 'A gift from 4PetsGo for {duration}',
    until: 'Active until {date}',
    months: (n) => (n === 12 ? '1 year' : n === 1 ? '1 month' : `${n} months`),
    perksTitle: 'What awaits you',
    perks: {
      club: ['Every Pet Sitter’s agenda to plan your holidays', 'A 1 % service fee instead of 5 %', 'Your requests first, with the crown', 'Alerts when your favourites become free'],
      pro: ['0 % commission on all your missions', 'Full statistics and the demand in your area', 'Agenda Pro: several visits and walks a day', 'The Pro badge and more visibility in search'],
    },
    cta: 'Open 4PetsGo',
    noCard: 'No bank card, no charge: your membership simply ends at the end of the period.',
    footer: 'You are receiving this e-mail because you have a 4PetsGo account.',
  },
  es: {
    subject: { club: 'Bienvenido al Owner Club', pro: 'Bienvenido a 4PetsGo Pro' },
    hello: '¡Enhorabuena, {name}!',
    official: { club: 'Ya forma parte oficialmente del Owner Club.', pro: 'Ya forma parte oficialmente de 4PetsGo Pro.' },
    gift: 'Regalo de 4PetsGo durante {duration}',
    until: 'Activo hasta el {date}',
    months: (n) => (n === 12 ? '1 año' : n === 1 ? '1 mes' : `${n} meses`),
    perksTitle: 'Lo que le espera',
    perks: {
      club: ['La agenda de todos los Pet Sitters para planificar sus vacaciones', 'Gastos de servicio del 1 % en lugar del 5 %', 'Sus solicitudes con prioridad, con la corona', 'Alertas cuando sus favoritos quedan libres'],
      pro: ['0 % de comisión en todas sus misiones', 'Estadísticas completas y la demanda en su zona', 'La Agenda Pro: varias visitas y paseos al día', 'La insignia Pro y más visibilidad en la búsqueda'],
    },
    cta: 'Abrir 4PetsGo',
    noCard: 'Sin tarjeta bancaria ni cargos: su suscripción termina sola al final del periodo.',
    footer: 'Recibe este correo porque tiene una cuenta en 4PetsGo.',
  },
  de: {
    subject: { club: 'Willkommen im Owner Club', pro: 'Willkommen bei 4PetsGo Pro' },
    hello: 'Herzlichen Glückwunsch, {name}!',
    official: { club: 'Sie sind jetzt offiziell Mitglied im Owner Club.', pro: 'Sie sind jetzt offiziell Mitglied bei 4PetsGo Pro.' },
    gift: 'Ein Geschenk von 4PetsGo für {duration}',
    until: 'Aktiv bis {date}',
    months: (n) => (n === 12 ? '1 Jahr' : n === 1 ? '1 Monat' : `${n} Monate`),
    perksTitle: 'Was Sie erwartet',
    perks: {
      club: ['Der Kalender aller Pet Sitter, um Ihren Urlaub zu planen', '1 % Servicegebühr statt 5 %', 'Ihre Anfragen zuerst, mit der Krone', 'Benachrichtigungen, wenn Ihre Favoriten frei werden'],
      pro: ['0 % Provision auf alle Ihre Aufträge', 'Vollständige Statistiken und die Nachfrage in Ihrer Gegend', 'Agenda Pro: mehrere Besuche und Spaziergänge pro Tag', 'Das Pro-Abzeichen und mehr Sichtbarkeit in der Suche'],
    },
    cta: '4PetsGo öffnen',
    noCard: 'Keine Bankkarte, keine Abbuchung: Ihre Mitgliedschaft endet von selbst am Ende des Zeitraums.',
    footer: 'Sie erhalten diese E-Mail, weil Sie ein 4PetsGo-Konto haben.',
  },
  it: {
    subject: { club: 'Benvenuto nell’Owner Club', pro: 'Benvenuto in 4PetsGo Pro' },
    hello: 'Congratulazioni, {name}!',
    official: { club: 'Fa ora ufficialmente parte dell’Owner Club.', pro: 'Fa ora ufficialmente parte di 4PetsGo Pro.' },
    gift: 'Un regalo di 4PetsGo per {duration}',
    until: 'Attivo fino al {date}',
    months: (n) => (n === 12 ? '1 anno' : n === 1 ? '1 mese' : `${n} mesi`),
    perksTitle: 'Cosa La aspetta',
    perks: {
      club: ['L’agenda di tutti i Pet Sitter per pianificare le vacanze', 'Commissione di servizio dell’1 % invece del 5 %', 'Le Sue richieste in priorità, con la corona', 'Avvisi quando i Suoi preferiti si liberano'],
      pro: ['0 % di commissione su tutte le Sue missioni', 'Statistiche complete e la domanda nella Sua zona', 'L’Agenda Pro: più visite e passeggiate al giorno', 'Il badge Pro e più visibilità nella ricerca'],
    },
    cta: 'Apri 4PetsGo',
    noCard: 'Nessuna carta, nessun addebito: l’abbonamento termina da solo alla fine del periodo.',
    footer: 'Riceve questa e-mail perché ha un account 4PetsGo.',
  },
  nl: {
    subject: { club: 'Welkom bij de Owner Club', pro: 'Welkom bij 4PetsGo Pro' },
    hello: 'Gefeliciteerd, {name}!',
    official: { club: 'U bent nu officieel lid van de Owner Club.', pro: 'U bent nu officieel lid van 4PetsGo Pro.' },
    gift: 'Een cadeau van 4PetsGo voor {duration}',
    until: 'Actief tot {date}',
    months: (n) => (n === 12 ? '1 jaar' : n === 1 ? '1 maand' : `${n} maanden`),
    perksTitle: 'Wat u te wachten staat',
    perks: {
      club: ['De agenda van alle oppassen om uw vakantie te plannen', '1 % servicekosten in plaats van 5 %', 'Voorrang voor uw aanvragen, met de kroon', 'Meldingen wanneer uw favorieten vrij worden'],
      pro: ['0 % commissie op al uw opdrachten', 'Volledige statistieken en de vraag in uw buurt', 'Agenda Pro: meerdere bezoeken en wandelingen per dag', 'De Pro-badge en meer zichtbaarheid in de zoekresultaten'],
    },
    cta: '4PetsGo openen',
    noCard: 'Geen bankkaart, geen afschrijving: uw lidmaatschap stopt vanzelf aan het einde van de periode.',
    footer: 'U ontvangt deze e-mail omdat u een 4PetsGo-account hebt.',
  },
};

/** The language of a country, for a member who never sent theirs (older app versions). */
const COUNTRY_LANG: Record<string, GiftLang> = { PT: 'pt', ES: 'es', DE: 'de', AT: 'de', IT: 'it', NL: 'nl', GB: 'en', IE: 'en', MT: 'en' };

/** The member's app language if we have it, else their country's, else French. */
export const giftLang = (lang: string | null | undefined, country?: string | null): GiftLang =>
  GIFT_LANGS.includes(lang as GiftLang) ? (lang as GiftLang) : (COUNTRY_LANG[country ?? ''] ?? 'fr');

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function formatGiftDate(iso: string, lang: GiftLang): string {
  return new Intl.DateTimeFormat(LOCALE[lang], { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' }).format(new Date(iso));
}

export type GiftEmailInput = { kind: GiftKind; lang: GiftLang; firstName: string; months: number; until: string };

export function giftEmail({ kind, lang, firstName, months, until }: GiftEmailInput): { subject: string; html: string; text: string } {
  const c = COPY[lang];
  const name = firstName.trim() || '';
  const hello = name ? c.hello.replace('{name}', name) : c.hello.replace(/,? ?\{name\}/, '');
  const duration = c.months(months);
  const date = formatGiftDate(until, lang);
  const link = `${SITE}/${kind === 'club' ? 'owner-club' : 'pro'}?lang=${lang}`;
  const title = kind === 'club' ? 'Owner Club' : '4PetsGo Pro';
  const perks = c.perks[kind]
    .map(
      (p) =>
        `<tr><td style="padding:6px 0;vertical-align:top;width:28px"><span style="display:inline-block;width:20px;height:20px;border-radius:10px;background:#24573A;color:#ffffff;font-size:12px;line-height:20px;text-align:center;font-weight:700">&#10003;</span></td><td style="padding:6px 0;font-size:15px;line-height:21px;color:#14231A">${esc(p)}</td></tr>`,
    )
    .join('');
  const html = `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light only">
<title>${esc(c.subject[kind])}</title>
</head>
<body style="margin:0;padding:0;background:#EEF4EA;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(c.official[kind])} ${esc(c.until.replace('{date}', date))}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#EEF4EA;padding:24px 12px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:24px;overflow:hidden;box-shadow:0 12px 32px rgba(18,48,31,0.12)">
  <tr><td align="center" style="background:linear-gradient(180deg,#E4F3DE 0%,#CFE7C6 100%);background-color:#DCEFD5;padding:28px 24px 64px">
    <img src="${SITE}/img/email/logo.png" width="120" alt="4PetsGo" style="display:block;width:120px;height:auto;border:0">
  </td></tr>
  <tr><td align="center" style="padding:0 24px">
    <img src="${SITE}/img/email/${kind}.png" width="104" height="104" alt="${title}" style="display:block;width:104px;height:104px;margin-top:-52px;border:0;border-radius:52px">
  </td></tr>
  <tr><td align="center" style="padding:16px 32px 0">
    <div style="display:inline-block;background:#FFF1DA;color:#8A5A00;border-radius:999px;padding:6px 14px;font-size:13px;font-weight:800;letter-spacing:0.2px">${title}</div>
    <h1 style="margin:16px 0 8px;font-size:28px;line-height:34px;color:#12301F;font-weight:800">${esc(hello)}</h1>
    <p style="margin:0;font-size:17px;line-height:25px;color:#33463A">${esc(c.official[kind])}</p>
  </td></tr>
  <tr><td style="padding:24px 32px 0">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F6FAF3;border:1px solid #E3E8E1;border-radius:18px">
      <tr><td align="center" style="padding:18px 16px">
        <div style="font-size:14px;color:#5E6B62">${esc(c.gift.replace('{duration}', duration))}</div>
        <div style="margin-top:6px;font-size:22px;line-height:28px;font-weight:800;color:#24573A">${esc(c.until.replace('{date}', date))}</div>
      </td></tr>
    </table>
  </td></tr>
  <tr><td style="padding:24px 32px 0">
    <div style="font-size:13px;font-weight:800;color:#5E6B62;margin-bottom:6px">${esc(c.perksTitle)}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${perks}</table>
  </td></tr>
  <tr><td align="center" style="padding:28px 32px 8px">
    <a href="${link}" style="display:inline-block;background:#24573A;background-image:linear-gradient(135deg,#3A7A52,#24573A 55%,#1A4029);color:#ffffff;text-decoration:none;font-weight:700;font-size:16px;border-radius:14px;padding:15px 30px">${esc(c.cta)}</a>
  </td></tr>
  <tr><td align="center" style="padding:12px 40px 28px">
    <p style="margin:0;font-size:13px;line-height:19px;color:#5E6B62">${esc(c.noCard)}</p>
  </td></tr>
</table>
<p style="margin:18px 0 0;font-size:12px;line-height:18px;color:#7A867E;max-width:520px">${esc(c.footer)}<br><a href="${SITE}" style="color:#24573A;text-decoration:none">4petsgo.com</a></p>
</td></tr>
</table>
</body>
</html>`;
  const text = [hello, '', c.official[kind], c.gift.replace('{duration}', duration), c.until.replace('{date}', date), '', c.perksTitle, ...c.perks[kind].map((p) => `- ${p}`), '', `${c.cta}: ${link}`, '', c.noCard, '', c.footer].join('\n');
  return { subject: c.subject[kind], html, text };
}

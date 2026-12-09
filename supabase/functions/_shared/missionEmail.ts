/**
 * The mission confirmation e-mail (founder's request, 09/12/2026): sent to both parties once the Owner's payment
 * confirms the mission, in each one's app language (7 languages). Each receives the mission (service, dates, pets,
 * trial night, identifier), the OTHER party's address and, for the Owner of a boarding, what to bring for the pet's
 * stay. Pure: subject, HTML (tables and inline styles, the only layout every mail client reads) and plain text.
 */
import { emailLang, type EmailLang } from './lang.ts';

export type MissionLang = EmailLang;
export type Service = 'boarding' | 'homeVisits' | 'dogWalking';
export type Party = 'owner' | 'sitter';
export type Address = { street: string; postal_code: string; town: string; country: string };
export type PartyDetails = {
  email: string | null;
  first_name: string | null;
  handle: string | null;
  language: string | null;
  country: string | null;
  deleted?: boolean;
  address: Address | null;
};
/** What `public.mission_confirmation_details` returns. */
export type MissionDetails = {
  request_id: string;
  owner_id: string;
  service: Service;
  start_date: string;
  end_date: string;
  days: number;
  trial_date: string | null;
  pets: string[];
  owner: PartyDetails;
  sitter: PartyDetails;
};

const SITE = 'https://4petsgo.com';
const LOCALE: Record<MissionLang, string> = { fr: 'fr-FR', pt: 'pt-PT', en: 'en-GB', es: 'es-ES', de: 'de-DE', it: 'it-IT', nl: 'nl-NL' };

type Copy = {
  subject: string; // {service} {date}
  hello: string; // {name}
  helloNoName: string;
  intro: Record<Party, string>; // {handle}
  service: Record<Service, string>;
  details: string;
  labels: { service: string; dates: string; pets: string; trial: string; mission: string };
  address: Record<Party, string>; // title of the other party's address, as seen by `Party`
  noAddress: string;
  shared: Record<Party, string>;
  bring: string;
  bringItems: string[];
  cta: string;
  calendar: string;
  footer: string;
};

const COPY: Record<MissionLang, Copy> = {
  fr: {
    subject: 'Mission confirmée · {service} du {date}',
    hello: 'Bonjour {name},',
    helloNoName: 'Bonjour,',
    intro: { owner: 'Votre paiement est bien reçu : votre mission avec {handle} est confirmée.', sitter: '{handle} a payé : votre mission est confirmée.' },
    service: { boarding: 'Garde à domicile', homeVisits: 'Visites à domicile', dogWalking: 'Promenade' },
    details: 'Votre mission',
    labels: { service: 'Service', dates: 'Dates', pets: 'Animaux', trial: 'Nuit d’essai', mission: 'Mission' },
    address: { owner: 'Adresse du Pet Sitter', sitter: 'Adresse du propriétaire' },
    noAddress: 'Pas encore indiquée : elle apparaîtra dans le chat de la mission.',
    shared: { owner: 'Le Pet Sitter a reçu votre adresse.', sitter: 'Le propriétaire a reçu votre adresse.' },
    bring: 'À ne pas oublier pour son séjour',
    bringItems: ['Sa nourriture et ses gamelles', 'Sa laisse ou son harnais', 'Son panier ou sa couverture', 'Ses jouets préférés', 'Ses médicaments et son carnet de santé'],
    cta: 'Ouvrir le chat de la mission',
    calendar: 'Dans l’app, « Ajouter à mon calendrier » place la mission dans Calendrier Apple, Google Agenda, Outlook ou FamilyWall.',
    footer: 'Vous recevez cet e-mail à propos d’une mission de votre compte 4PetsGo.',
  },
  pt: {
    subject: 'Missão confirmada · {service} de {date}',
    hello: 'Olá {name},',
    helloNoName: 'Olá,',
    intro: { owner: 'O seu pagamento foi recebido: a sua missão com {handle} está confirmada.', sitter: '{handle} pagou: a sua missão está confirmada.' },
    service: { boarding: 'Estadia em casa', homeVisits: 'Visitas ao domicílio', dogWalking: 'Passeio' },
    details: 'A sua missão',
    labels: { service: 'Serviço', dates: 'Datas', pets: 'Animais', trial: 'Noite de teste', mission: 'Missão' },
    address: { owner: 'Morada do Pet Sitter', sitter: 'Morada do dono' },
    noAddress: 'Ainda não indicada: vai aparecer no chat da missão.',
    shared: { owner: 'O Pet Sitter recebeu a sua morada.', sitter: 'O dono recebeu a sua morada.' },
    bring: 'Não se esqueça para a estadia',
    bringItems: ['A comida e as taças', 'A trela ou o peitoral', 'A cama ou a manta', 'Os brinquedos preferidos', 'Os medicamentos e o boletim de saúde'],
    cta: 'Abrir o chat da missão',
    calendar: 'Na app, « Adicionar ao meu calendário » coloca a missão no Calendário Apple, Google Calendar, Outlook ou FamilyWall.',
    footer: 'Recebe este e-mail sobre uma missão da sua conta 4PetsGo.',
  },
  en: {
    subject: 'Mission confirmed · {service} on {date}',
    hello: 'Hello {name},',
    helloNoName: 'Hello,',
    intro: { owner: 'Your payment has been received: your mission with {handle} is confirmed.', sitter: '{handle} has paid: your mission is confirmed.' },
    service: { boarding: 'Home boarding', homeVisits: 'Home visits', dogWalking: 'Dog walking' },
    details: 'Your mission',
    labels: { service: 'Service', dates: 'Dates', pets: 'Pets', trial: 'Trial night', mission: 'Mission' },
    address: { owner: 'Pet Sitter’s address', sitter: 'Owner’s address' },
    noAddress: 'Not given yet: it will appear in the mission chat.',
    shared: { owner: 'The Pet Sitter has received your address.', sitter: 'The owner has received your address.' },
    bring: 'Don’t forget for the stay',
    bringItems: ['Their food and bowls', 'Their lead or harness', 'Their bed or blanket', 'Their favourite toys', 'Their medication and health record'],
    cta: 'Open the mission chat',
    calendar: 'In the app, “Add to my calendar” puts the mission in Apple Calendar, Google Calendar, Outlook or FamilyWall.',
    footer: 'You are receiving this e-mail about a mission of your 4PetsGo account.',
  },
  es: {
    subject: 'Misión confirmada · {service} del {date}',
    hello: 'Hola {name}:',
    helloNoName: 'Hola:',
    intro: { owner: 'Hemos recibido tu pago: tu misión con {handle} está confirmada.', sitter: '{handle} ha pagado: tu misión está confirmada.' },
    service: { boarding: 'Cuidado en casa', homeVisits: 'Visitas a domicilio', dogWalking: 'Paseo' },
    details: 'Tu misión',
    labels: { service: 'Servicio', dates: 'Fechas', pets: 'Animales', trial: 'Noche de prueba', mission: 'Misión' },
    address: { owner: 'Dirección del Pet Sitter', sitter: 'Dirección del propietario' },
    noAddress: 'Aún no indicada: aparecerá en el chat de la misión.',
    shared: { owner: 'El Pet Sitter ha recibido tu dirección.', sitter: 'El propietario ha recibido tu dirección.' },
    bring: 'No olvides para la estancia',
    bringItems: ['Su comida y sus cuencos', 'Su correa o arnés', 'Su cama o manta', 'Sus juguetes favoritos', 'Sus medicamentos y su cartilla sanitaria'],
    cta: 'Abrir el chat de la misión',
    calendar: 'En la app, «Añadir a mi calendario» pone la misión en Calendario de Apple, Google Calendar, Outlook o FamilyWall.',
    footer: 'Recibes este e-mail por una misión de tu cuenta 4PetsGo.',
  },
  de: {
    subject: 'Auftrag bestätigt · {service} am {date}',
    hello: 'Hallo {name},',
    helloNoName: 'Hallo,',
    intro: { owner: 'Ihre Zahlung ist eingegangen: Ihr Auftrag mit {handle} ist bestätigt.', sitter: '{handle} hat bezahlt: Ihr Auftrag ist bestätigt.' },
    service: { boarding: 'Betreuung zu Hause', homeVisits: 'Hausbesuche', dogWalking: 'Gassi gehen' },
    details: 'Ihr Auftrag',
    labels: { service: 'Leistung', dates: 'Daten', pets: 'Tiere', trial: 'Probenacht', mission: 'Auftrag' },
    address: { owner: 'Adresse des Pet Sitters', sitter: 'Adresse des Besitzers' },
    noAddress: 'Noch nicht angegeben: sie erscheint im Chat des Auftrags.',
    shared: { owner: 'Der Pet Sitter hat Ihre Adresse erhalten.', sitter: 'Der Besitzer hat Ihre Adresse erhalten.' },
    bring: 'Für den Aufenthalt nicht vergessen',
    bringItems: ['Futter und Näpfe', 'Leine oder Geschirr', 'Körbchen oder Decke', 'Lieblingsspielzeug', 'Medikamente und Impfpass'],
    cta: 'Chat des Auftrags öffnen',
    calendar: 'In der App trägt „Zu meinem Kalender hinzufügen“ den Auftrag in Apple Kalender, Google Kalender, Outlook oder FamilyWall ein.',
    footer: 'Sie erhalten diese E-Mail zu einem Auftrag Ihres 4PetsGo-Kontos.',
  },
  it: {
    subject: 'Missione confermata · {service} del {date}',
    hello: 'Ciao {name},',
    helloNoName: 'Ciao,',
    intro: { owner: 'Il tuo pagamento è stato ricevuto: la tua missione con {handle} è confermata.', sitter: '{handle} ha pagato: la tua missione è confermata.' },
    service: { boarding: 'Pensione a domicilio', homeVisits: 'Visite a domicilio', dogWalking: 'Passeggiata' },
    details: 'La tua missione',
    labels: { service: 'Servizio', dates: 'Date', pets: 'Animali', trial: 'Notte di prova', mission: 'Missione' },
    address: { owner: 'Indirizzo del Pet Sitter', sitter: 'Indirizzo del proprietario' },
    noAddress: 'Non ancora indicato: comparirà nella chat della missione.',
    shared: { owner: 'Il Pet Sitter ha ricevuto il tuo indirizzo.', sitter: 'Il proprietario ha ricevuto il tuo indirizzo.' },
    bring: 'Da non dimenticare per il soggiorno',
    bringItems: ['Il suo cibo e le ciotole', 'Il guinzaglio o la pettorina', 'La cuccia o la coperta', 'I giochi preferiti', 'I farmaci e il libretto sanitario'],
    cta: 'Apri la chat della missione',
    calendar: 'Nell’app, «Aggiungi al mio calendario» inserisce la missione in Calendario Apple, Google Calendar, Outlook o FamilyWall.',
    footer: 'Ricevi questa e-mail per una missione del tuo account 4PetsGo.',
  },
  nl: {
    subject: 'Missie bevestigd · {service} op {date}',
    hello: 'Hallo {name},',
    helloNoName: 'Hallo,',
    intro: { owner: 'Uw betaling is ontvangen: uw missie met {handle} is bevestigd.', sitter: '{handle} heeft betaald: uw missie is bevestigd.' },
    service: { boarding: 'Opvang aan huis', homeVisits: 'Huisbezoeken', dogWalking: 'Uitlaten' },
    details: 'Uw missie',
    labels: { service: 'Dienst', dates: 'Data', pets: 'Dieren', trial: 'Proefnacht', mission: 'Missie' },
    address: { owner: 'Adres van de Pet Sitter', sitter: 'Adres van de eigenaar' },
    noAddress: 'Nog niet opgegeven: het verschijnt in de chat van de missie.',
    shared: { owner: 'De Pet Sitter heeft uw adres ontvangen.', sitter: 'De eigenaar heeft uw adres ontvangen.' },
    bring: 'Niet vergeten voor het verblijf',
    bringItems: ['Voer en bakjes', 'Riem of tuigje', 'Mand of deken', 'Favoriete speeltjes', 'Medicijnen en gezondheidsboekje'],
    cta: 'Chat van de missie openen',
    calendar: 'In de app zet „Toevoegen aan mijn agenda” de missie in Apple Agenda, Google Agenda, Outlook of FamilyWall.',
    footer: 'U ontvangt deze e-mail over een missie van uw 4PetsGo-account.',
  },
};

/** The member's app language, else their country's, else French (same rule as the other e-mails). */
export const missionLang = (p: Pick<PartyDetails, 'language' | 'country'>): MissionLang => emailLang(p.language, p.country);

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function formatMissionDay(iso: string, lang: MissionLang): string {
  return new Intl.DateTimeFormat(LOCALE[lang], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${iso.slice(0, 10)}T12:00:00Z`),
  );
}

export const addressText = (a: Address) => `${a.street}, ${a.postal_code} ${a.town}`;

/** The e-mail for `to` ("owner" or "sitter"), or undefined when they have no e-mail or closed their account. */
export function missionEmail(d: MissionDetails, to: Party): { to: string; subject: string; html: string; text: string; lang: MissionLang } | undefined {
  const me = d[to];
  const other = to === 'owner' ? d.sitter : d.owner;
  if (!me.email || me.deleted) return undefined;
  const lang = missionLang(me);
  const c = COPY[lang];
  const name = (me.first_name ?? '').trim();
  const hello = name ? c.hello.replace('{name}', name) : c.helloNoName;
  const handle = other.handle ? `@${other.handle}` : '4PetsGo';
  const service = c.service[d.service];
  const start = formatMissionDay(d.start_date, lang);
  const singleDay = d.service === 'dogWalking' || d.start_date.slice(0, 10) === d.end_date.slice(0, 10);
  const dates = singleDay ? start : `${start} → ${formatMissionDay(d.end_date, lang)}`;
  const subject = `${c.subject.replace('{service}', service).replace('{date}', formatMissionDay(d.start_date, lang))} · 4PetsGo`;
  const intro = c.intro[to].replace('{handle}', handle);
  const link = `${SITE}/mission/${encodeURIComponent(d.request_id)}?lang=${lang}`;
  const bring = to === 'owner' && d.service === 'boarding';
  const rows: [string, string][] = [
    [c.labels.service, service],
    [c.labels.dates, dates],
    ...(d.pets.length ? ([[c.labels.pets, d.pets.join(', ')]] as [string, string][]) : []),
    ...(d.trial_date ? ([[c.labels.trial, formatMissionDay(d.trial_date, lang)]] as [string, string][]) : []),
    [c.labels.mission, d.request_id],
  ];
  const address = other.address ? addressText(other.address) : undefined;

  const detailRows = rows
    .map(
      ([k, v]) =>
        `<tr><td style="padding:6px 0;font-size:14px;color:#5E6B62;width:38%;vertical-align:top">${esc(k)}</td><td style="padding:6px 0;font-size:15px;line-height:21px;color:#14231A;font-weight:600">${esc(v)}</td></tr>`,
    )
    .join('');
  const bringRows = c.bringItems
    .map(
      (p) =>
        `<tr><td style="padding:5px 0;vertical-align:top;width:28px"><span style="display:inline-block;width:20px;height:20px;border-radius:10px;background:#24573A;color:#ffffff;font-size:12px;line-height:20px;text-align:center;font-weight:700">&#10003;</span></td><td style="padding:5px 0;font-size:15px;line-height:21px;color:#14231A">${esc(p)}</td></tr>`,
    )
    .join('');
  const mapLink = address ? `https://www.openstreetmap.org/search?query=${encodeURIComponent(address)}` : undefined;

  const html = `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light only">
<title>${esc(subject)}</title>
</head>
<body style="margin:0;padding:0;background:#EEF4EA;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(intro)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#EEF4EA;padding:24px 12px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:24px;overflow:hidden;box-shadow:0 12px 32px rgba(18,48,31,0.12)">
  <tr><td align="center" style="background-color:#DCEFD5;background:linear-gradient(180deg,#E4F3DE 0%,#CFE7C6 100%);padding:28px 24px">
    <img src="${SITE}/img/email/logo.png" width="120" alt="4PetsGo" style="display:block;width:120px;height:auto;border:0">
  </td></tr>
  <tr><td style="padding:24px 32px 0">
    <h1 style="margin:0 0 8px;font-size:26px;line-height:32px;color:#12301F;font-weight:800">${esc(hello)}</h1>
    <p style="margin:0;font-size:17px;line-height:25px;color:#33463A">${esc(intro)}</p>
  </td></tr>
  <tr><td style="padding:20px 32px 0">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F6FAF3;border:1px solid #E3E8E1;border-radius:18px">
      <tr><td style="padding:16px 18px">
        <div style="font-size:13px;font-weight:800;color:#5E6B62;margin-bottom:4px">${esc(c.details)}</div>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${detailRows}</table>
      </td></tr>
    </table>
  </td></tr>
  <tr><td style="padding:16px 32px 0">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #CFE7C6;border-radius:18px">
      <tr><td style="padding:16px 18px">
        <div style="font-size:13px;font-weight:800;color:#5E6B62">${esc(c.address[to])}</div>
        ${
          address
            ? `<div style="margin-top:6px;font-size:17px;line-height:24px;font-weight:700;color:#24573A"><a href="${mapLink}" style="color:#24573A;text-decoration:none">${esc(address)}</a></div>`
            : `<div style="margin-top:6px;font-size:15px;line-height:21px;color:#5E6B62">${esc(c.noAddress)}</div>`
        }
        <div style="margin-top:8px;font-size:13px;line-height:18px;color:#5E6B62">${esc(c.shared[to])}</div>
      </td></tr>
    </table>
  </td></tr>
  ${
    bring
      ? `<tr><td style="padding:20px 32px 0">
    <div style="font-size:13px;font-weight:800;color:#5E6B62;margin-bottom:6px">${esc(c.bring)}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${bringRows}</table>
  </td></tr>`
      : ''
  }
  <tr><td align="center" style="padding:28px 32px 8px">
    <a href="${link}" style="display:inline-block;background:#24573A;background-image:linear-gradient(135deg,#3A7A52,#24573A 55%,#1A4029);color:#ffffff;text-decoration:none;font-weight:700;font-size:16px;border-radius:14px;padding:15px 30px">${esc(c.cta)}</a>
  </td></tr>
  <tr><td align="center" style="padding:12px 40px 28px">
    <p style="margin:0;font-size:13px;line-height:19px;color:#5E6B62">${esc(c.calendar)}</p>
  </td></tr>
</table>
<p style="margin:18px 0 0;font-size:12px;line-height:18px;color:#7A867E;max-width:520px">${esc(c.footer)}<br><a href="${SITE}" style="color:#24573A;text-decoration:none">4petsgo.com</a></p>
</td></tr>
</table>
</body>
</html>`;

  const text = [
    hello,
    '',
    intro,
    '',
    c.details,
    ...rows.map(([k, v]) => `${k}: ${v}`),
    '',
    `${c.address[to]}: ${address ?? c.noAddress}`,
    c.shared[to],
    ...(bring ? ['', c.bring, ...c.bringItems.map((p) => `- ${p}`)] : []),
    '',
    `${c.cta}: ${link}`,
    '',
    c.calendar,
    '',
    c.footer,
  ].join('\n');
  return { to: me.email, subject, html, text, lang };
}

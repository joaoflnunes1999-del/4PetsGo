/**
 * Mentions légales (legal review of 31/12/2026): the data of the page site/mentions-legales.html and of the consumer
 * mediator of the Conditions. Never invented: every field stays null until the founder gives it (editor and registration: INSEE « avis de situation » of 29/12/2026, business active from 01/01/2027). build-site writes the
 * page, its footer link and its sitemap entry only once every field is filled (no « [ … ] », no empty field); until
 * then the page does not exist. The app's Settings row follows LEGAL_NOTICE_PUBLISHED (src/features/legal/legalNotice.ts).
 */
export const LEGAL_NOTICE = {
  /** « João … Nunes, EI » for a sole trader, or the company's name, legal form and share capital. */
  editorName: 'João Frederico Lourenço Nunes, entrepreneur individuel (EI), nom commercial 4PetsGo',
  editorAddress: '30 avenue Maréchal Foch, 69006 Lyon, France',
  /** SIREN or RCS / RNE number. */
  registration: 'SIREN 954 028 338 · SIRET 954 028 338 00026 (répertoire SIRENE, INSEE)',
  /** Intra-EU VAT number, or « TVA non applicable, art. 293 B du CGI ». */
  vat: null,
  phone: null,
  email: '4petsgo@gmail.com',
  publicationManager: null,
  /** Hosting provider: name, address and phone (the founder confirms which ones). */
  hostName: null,
  hostAddress: null,
  hostPhone: null,
  /** Consumer mediator (art. L612-1 Code de la consommation). */
  mediatorName: null,
  mediatorAddress: null,
  mediatorWebsite: null,
};

/** Every field filled with real text: no null, no empty string, no « [ » placeholder. */
export const legalNoticeReady = (n = LEGAL_NOTICE) => Object.values(n).every((v) => typeof v === 'string' && v.trim() !== '' && !/[[\]]/.test(v));

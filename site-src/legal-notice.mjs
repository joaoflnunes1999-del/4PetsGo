/**
 * Mentions légales (legal review of 31/12/2026): the data of the page site/mentions-legales.html and of the consumer
 * mediator of the Conditions. Never invented: every field stays null until the founder gives it. build-site writes the
 * page, its footer link and its sitemap entry only once every field is filled (no « [ … ] », no empty field); until
 * then the page does not exist. The app's Settings row follows LEGAL_NOTICE_PUBLISHED (src/features/legal/legalNotice.ts).
 */
export const LEGAL_NOTICE = {
  /** « João … Nunes, EI » for a sole trader, or the company's name, legal form and share capital. */
  editorName: null,
  editorAddress: null,
  /** SIREN or RCS / RNE number. */
  registration: null,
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

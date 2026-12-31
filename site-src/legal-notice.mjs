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
  publicationManager: 'João Frederico Lourenço Nunes',
  /** Hosting providers, confirmed by the founder on 31/12/2026: Cloudflare (address on cloudflare.com, phone of its SEC
   * filings) and Supabase (contracting entity and address of its Terms of Service; no public phone: ⚠️ ask the lawyer). */
  hostName: 'Cloudflare, Inc. (site et application) · Supabase Pte. Ltd. (base de données et fichiers, serveurs dans l’Union européenne)',
  hostAddress: 'Cloudflare : 101 Townsend Street, San Francisco, CA 94107, États-Unis · Supabase : 65 Chulia Street #38-02/03, OCBC Centre, Singapour 049513',
  hostPhone: 'Cloudflare : +1 888 993 5273 · Supabase : pas de numéro public, legal@supabase.io',
  /** Consumer mediator (art. L612-1 Code de la consommation). */
  mediatorName: null,
  mediatorAddress: null,
  mediatorWebsite: null,
};

/** Every field filled with real text: no null, no empty string, no « [ » placeholder. */
export const legalNoticeReady = (n = LEGAL_NOTICE) => Object.values(n).every((v) => typeof v === 'string' && v.trim() !== '' && !/[[\]]/.test(v));

/**
 * Display-time translation. French stays the source language and the key: the dictionary of another
 * language maps each French sentence to its translation. Sentences built with values use "{0}" patterns
 * ("Encore {0} Paw Points pour atteindre {1}."); in a translation, "{n?a:b}" picks "a" when value n is
 * not empty (French plural suffixes such as "s" or "ent") and "b" otherwise, and "{n|one|other}" picks by
 * count ("one" when value n is 1). A placeholder glued to a word ("réalisée{2}") only captures letters.
 * Dates are converted too.
 */
export type Language = 'fr' | 'pt' | 'en' | 'es' | 'de' | 'nl' | 'it';
export type Dictionary = Record<string, string>;

const SUPPORTED: readonly Language[] = ['fr', 'pt', 'en', 'es', 'de', 'nl', 'it'];
/** A device language code ("de", "pt", "en"…) → the app's language; French when the app doesn't have it. */
export const languageFromCode = (code?: string | null): Language => {
  const c = (code ?? '').toLowerCase().slice(0, 2) as Language;
  return SUPPORTED.includes(c) ? c : 'fr';
};

/**
 * The language asked for by a link ("?lang=de" from 4petsgo.com in German), or undefined: the web app then opens
 * in the website's language (founder's request, 02/12/2026). Unknown codes are ignored.
 */
export function languageFromQuery(search: string): Language | undefined {
  const raw = new URLSearchParams(search).get('lang');
  const c = (raw ?? '').toLowerCase().slice(0, 2) as Language;
  return raw && SUPPORTED.includes(c) ? c : undefined;
}

type Pattern = { re: RegExp; out: string; literal: number };
type Compiled = { exact: Map<string, string>; patterns: Pattern[]; cache: Map<string, string> };

const norm = (s: string) => s.replace(/ /g, ' ');
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const compiled = new WeakMap<Dictionary, Compiled>();

function compile(dict: Dictionary): Compiled {
  let c = compiled.get(dict);
  if (c) return c;
  const exact = new Map<string, string>();
  const patterns: Pattern[] = [];
  for (const [k, v] of Object.entries(dict)) {
    const key = norm(k);
    if (/\{\d+\}/.test(key)) {
      const parts = key.split(/\{\d+\}/);
      const order = [...key.matchAll(/\{(\d+)\}/g)].map((m) => Number(m[1]));
      // A placeholder right after a letter is a plural suffix: letters only, so "réalisée{2}{3}" splits right.
      const body = parts.map((part, i) => (i === 0 ? escape(part) : (/\p{L}$/u.test(parts[i - 1]) ? '(\\p{L}*)' : '([\\s\\S]*?)') + escape(part))).join('');
      const re = new RegExp(`^${body}$`, 'u');
      // Remember which capture holds which placeholder number.
      patterns.push({ re, out: v.replace(/\{(\d+)/g, (_, n) => `{#${order.indexOf(Number(n))}`), literal: parts.join('').length });
    } else exact.set(key, v);
  }
  patterns.sort((a, b) => b.literal - a.literal);
  c = { exact, patterns, cache: new Map() };
  compiled.set(dict, c);
  return c;
}

type DateWords = {
  days: Record<string, string>;
  months: Record<string, string>;
  longMonths: Record<string, string>;
  /** "novembre 2026" → "novembro de 2026", "November 2026"… */
  monthYear: (month: string, year: string) => string;
  /** "mar. 1 déc." → "ter. 1 dez.", "Tue 1 Dec", "Di., 1. Dez."… */
  dayDate: (day: string, n: string, month: string) => string;
  /** "22 déc." → "22 dez.", "22 Dec", "22. Dez."… */
  date: (n: string, month: string) => string;
};
const FR_DAYS = ['dim', 'lun', 'mar', 'mer', 'jeu', 'ven', 'sam'];
const FR_MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const FR_LONG = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const zip = (keys: string[], values: string[]) => Object.fromEntries(keys.map((k, i) => [k, values[i]]));
const words = (days: string[], months: string[], long: string[], rest: Pick<DateWords, 'monthYear' | 'dayDate' | 'date'>): DateWords => ({
  days: zip(FR_DAYS, days),
  months: zip(FR_MONTHS, months),
  longMonths: zip(FR_LONG, long),
  ...rest,
});
const DATE_WORDS: Partial<Record<Language, DateWords>> = {
  pt: words(
    ['dom.', 'seg.', 'ter.', 'qua.', 'qui.', 'sex.', 'sáb.'],
    ['jan.', 'fev.', 'mar.', 'abr.', 'mai.', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.'],
    ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'],
    { monthYear: (m, y) => `${m} de ${y}`, dayDate: (d, n, m) => `${d} ${n} ${m}`, date: (n, m) => `${n} ${m}` },
  ),
  en: words(
    ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    { monthYear: (m, y) => `${m} ${y}`, dayDate: (d, n, m) => `${d} ${n} ${m}`, date: (n, m) => `${n} ${m}` },
  ),
  es: words(
    ['dom.', 'lun.', 'mar.', 'mié.', 'jue.', 'vie.', 'sáb.'],
    ['ene.', 'feb.', 'mar.', 'abr.', 'may.', 'jun.', 'jul.', 'ago.', 'sept.', 'oct.', 'nov.', 'dic.'],
    ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
    { monthYear: (m, y) => `${m} de ${y}`, dayDate: (d, n, m) => `${d} ${n} ${m}`, date: (n, m) => `${n} ${m}` },
  ),
  de: words(
    ['So.', 'Mo.', 'Di.', 'Mi.', 'Do.', 'Fr.', 'Sa.'],
    ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sept.', 'Okt.', 'Nov.', 'Dez.'],
    ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'],
    { monthYear: (m, y) => `${m} ${y}`, dayDate: (d, n, m) => `${d}, ${n}. ${m}`, date: (n, m) => `${n}. ${m}` },
  ),
  nl: words(
    ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za'],
    ['jan.', 'feb.', 'mrt.', 'apr.', 'mei', 'jun.', 'jul.', 'aug.', 'sep.', 'okt.', 'nov.', 'dec.'],
    ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'],
    { monthYear: (m, y) => `${m} ${y}`, dayDate: (d, n, m) => `${d} ${n} ${m}`, date: (n, m) => `${n} ${m}` },
  ),
  it: words(
    ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'],
    ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'],
    ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'],
    { monthYear: (m, y) => `${m} ${y}`, dayDate: (d, n, m) => `${d} ${n} ${m}`, date: (n, m) => `${n} ${m}` },
  ),
};
const MONTH_RE = '(janv\\.|févr\\.|mars|avr\\.|mai|juin|juil\\.|août|sept\\.|oct\\.|nov\\.|déc\\.)';

/**
 * French dates of the interface in another language: "mar. 1 déc." → "ter. 1 dez." / "Tue 1 Dec",
 * "22 déc. · 14:00" → "22 dez. · 14:00", "novembre 2026" → "novembro de 2026" / "November 2026".
 */
export function convertDates(s: string, lang: Language = 'pt'): string {
  const w = DATE_WORDS[lang];
  if (!w) return s;
  return s
    .replace(new RegExp(`\\b(dim|lun|mar|mer|jeu|ven|sam)\\. (\\d{1,2}) ${MONTH_RE}`, 'g'), (_, d, n, m) => w.dayDate(w.days[d], n, w.months[m]))
    .replace(new RegExp(`(^|[^\\p{L}])(\\d{1,2}) ${MONTH_RE}(?=$|[\\s,·])`, 'gu'), (_, pre, n, m) => `${pre}${w.date(n, w.months[m])}`)
    .replace(/\b(janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre) (\d{4})/g, (_, m, y) => w.monthYear(w.longMonths[m], y))
    .replace(/(\d{1,2}\.? \S+\.?),? à (\d{2}:\d{2})/g, '$1, $2');
}

function fill(out: string, values: string[], sub: (s: string) => string): string {
  return out
    .replace(/\{#(\d+)\?([^:}]*):([^}]*)\}/g, (_, i, a, b) => (values[Number(i)] ? a : b))
    .replace(/\{#(\d+)\|([^|}]*)\|([^}]*)\}/g, (_, i, one, other) => (values[Number(i)]?.trim() === '1' ? one : other))
    .replace(/\{#(\d+)\}/g, (_, i) => sub(values[Number(i)] ?? ''));
}

export function translate(text: string, lang: Language, dict: Dictionary | undefined): string {
  if (lang === 'fr' || !dict || !text) return text;
  const lead = text.match(/^\s*/)![0];
  const trail = text.slice(lead.length).match(/\s*$/)![0];
  const core = norm(text.slice(lead.length, text.length - trail.length));
  if (!core || !/\p{L}/u.test(core)) return text;
  const c = compile(dict);
  let res = c.cache.get(core);
  if (res === undefined) {
    const sub = (s: string) => (s === core ? s : translate(s, lang, dict));
    res = c.exact.get(core);
    if (res === undefined) {
      for (const p of c.patterns) {
        const m = core.match(p.re);
        if (m) {
          res = fill(p.out, m.slice(1), sub);
          break;
        }
      }
    }
    res = convertDates(res ?? core, lang);
    c.cache.set(core, res);
  }
  return lead + res + trail;
}

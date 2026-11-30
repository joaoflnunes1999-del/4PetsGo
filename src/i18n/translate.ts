/**
 * Display-time translation. French stays the source language and the key: the dictionary of another
 * language maps each French sentence to its translation. Sentences built with values use "{0}" patterns
 * ("Encore {0} Paw Points pour atteindre {1}."); in a translation, "{n?a:b}" picks "a" when value n is
 * not empty (French plural suffixes such as "s" or "ent") and "b" otherwise, and "{n|one|other}" picks by
 * count ("one" when value n is 1). A placeholder glued to a word ("réalisée{2}") only captures letters.
 * Dates are converted too.
 */
export type Language = 'fr' | 'pt';
export type Dictionary = Record<string, string>;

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

const DAYS_PT: Record<string, string> = { dim: 'dom.', lun: 'seg.', mar: 'ter.', mer: 'qua.', jeu: 'qui.', ven: 'sex.', sam: 'sáb.' };
const MONTHS_PT: Record<string, string> = {
  'janv.': 'jan.', 'févr.': 'fev.', mars: 'mar.', 'avr.': 'abr.', mai: 'mai.', juin: 'jun.',
  'juil.': 'jul.', août: 'ago.', 'sept.': 'set.', 'oct.': 'out.', 'nov.': 'nov.', 'déc.': 'dez.',
};
const LONG_MONTHS_PT: Record<string, string> = {
  janvier: 'janeiro', février: 'fevereiro', mars: 'março', avril: 'abril', mai: 'maio', juin: 'junho',
  juillet: 'julho', août: 'agosto', septembre: 'setembro', octobre: 'outubro', novembre: 'novembro', décembre: 'dezembro',
};
const MONTH_RE = '(janv\\.|févr\\.|mars|avr\\.|mai|juin|juil\\.|août|sept\\.|oct\\.|nov\\.|déc\\.)';

/** "mar. 1 déc." → "ter. 1 dez.", "22 déc. · 14:00" → "22 dez. · 14:00", "novembre 2026" → "novembro de 2026". */
export function convertDates(s: string): string {
  return s
    .replace(new RegExp(`\\b(dim|lun|mar|mer|jeu|ven|sam)\\. (\\d{1,2}) ${MONTH_RE}`, 'g'), (_, d, n, m) => `${DAYS_PT[d]} ${n} ${MONTHS_PT[m]}`)
    .replace(new RegExp(`(^|[^\\p{L}])(\\d{1,2}) ${MONTH_RE}(?=$|[\\s,·])`, 'gu'), (_, pre, n, m) => `${pre}${n} ${MONTHS_PT[m]}`)
    .replace(/\b(janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre) (\d{4})/g, (_, m, y) => `${LONG_MONTHS_PT[m]} de ${y}`)
    .replace(/(\d{1,2} \S+\.?),? à (\d{2}:\d{2})/g, '$1, $2');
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
    res = convertDates(res ?? core);
    c.cache.set(core, res);
  }
  return lead + res + trail;
}

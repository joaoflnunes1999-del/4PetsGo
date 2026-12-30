/**
 * The letters found stay dark, the rest of the name turns grey (member search, 30/12/2026): the name split around
 * the first match of the query, accents and case ignored, so « ines » finds « Inès41 ».
 */
export type Part = { text: string; hit: boolean };

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function highlight(name: string, query: string): Part[] {
  const q = fold(query.replace(/^@/, '').trim());
  if (!q) return [{ text: name, hit: true }];
  // Fold letter by letter so positions in the folded name match the original one.
  const letters = [...name];
  const folded = letters.map(fold);
  const flat = folded.join('');
  const at = flat.indexOf(q);
  if (at < 0) return [{ text: name, hit: false }];
  let pos = 0;
  let start = -1;
  let end = -1;
  folded.forEach((f, i) => {
    if (start < 0 && pos >= at) start = i;
    pos += f.length;
    if (end < 0 && pos >= at + q.length) end = i + 1;
  });
  const parts: Part[] = [
    { text: letters.slice(0, start).join(''), hit: false },
    { text: letters.slice(start, end).join(''), hit: true },
    { text: letters.slice(end).join(''), hit: false },
  ];
  return parts.filter((p) => p.text);
}

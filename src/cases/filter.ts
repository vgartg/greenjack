import type { Row } from './types';

/** `word`, `-word`, `"two words"`: every one has to fit. */
export function parseFilter(text: string): { word: string; not: boolean }[] {
  return [...text.matchAll(/(-?)(?:"([^"]*)"|(\S+))/g)]
    .map((m) => ({ not: m[1] === '-', word: (m[2] ?? m[3] ?? '').toLowerCase() }))
    .filter((x) => x.word && x.word !== '-');
}

export function filterRows(rows: Row[], text: string): Row[] {
  const words = parseFilter(text);
  return rows.filter((r) => {
    const line = `${r.time} ${r.text}\n${r.more}`.toLowerCase();
    return words.every((w) => line.includes(w.word) !== w.not);
  });
}

/** Things in a line worth filtering by: addresses, names, sessions, answers. */
const PIECE = /\b\d{1,3}(?:\.\d{1,3}){3}\b|\b(?:user|sid|by)[= ][\w.-]+|(?<= )[1-5]\d\d(?= \d+$)/g;

export const pieces = (text: string) => [...text.matchAll(PIECE)].map((m) => ({ at: m.index, text: m[0] }));

/** Who and what turns up how often among these lines. */
export function tally(rows: Row[]): { text: string; n: number }[] {
  const count = new Map<string, number>();
  for (const r of rows) for (const p of new Set(pieces(r.text).map((x) => x.text))) count.set(p, (count.get(p) ?? 0) + 1);
  return [...count].map(([text, n]) => ({ text, n })).sort((a, b) => b.n - a.n || (a.text < b.text ? -1 : 1));
}

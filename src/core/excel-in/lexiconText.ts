// Text tools of the Lexicon: `normText` (accents, case, look-alike letters), `phraseKey`, `phraseForms` (singular/plural) and
//   `editDistance` (Damerau, bounded).
//
// Does NOT: know any concept (lexiconData.ts) or match anything (lexicon.ts).
// Owner layer: core/excel-in (pure: no fs, no Electron, no React).
// Why: ported from main (#343, «Μηχανή προσαρμογής 1/4»); the Lexicon was one 840-line file, split to meet the size rules.
// Covering test: test/lexicon.test.ts, test/shape-accuracy.test.ts.

// ------------------------------------------------------------------ normalisation
// «Σιτιστές-Γραφείς» → «ΣΙΤΙΣΤΕΣ ΓΡΑΦΕΙΣ»: upper case, no accents, final sigma, Latin look-alikes → Greek, dots and hyphens → spaces
const LOOK: Record<string, string> = {
  A: 'Α',
  B: 'Β',
  E: 'Ε',
  H: 'Η',
  I: 'Ι',
  K: 'Κ',
  M: 'Μ',
  N: 'Ν',
  O: 'Ο',
  P: 'Ρ',
  T: 'Τ',
  X: 'Χ',
  Y: 'Υ',
  Z: 'Ζ',
};
export function normText(s: unknown): string {
  let t = String(s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ΄΅΄ʹ'’`´]/g, '')
    .toUpperCase()
    .replace(/[A-Z]/g, (c) => LOOK[c] || c);
  t = t
    .replace(/[ \t\r\n]+/g, ' ')
    .replace(/\.(?=\p{L})/gu, '')
    .replace(/(\p{L})\.(?=\s|$|[/\-,;)])/gu, '$1'); // Ε.Π.Ο.Π. → ΕΠΟΠ
  // «Ο/Σ», «Ο-Σ», «Α/Α»: single letters joined by a slash or hyphen are one abbreviation
  for (let i = 0; i < 3; i++) t = t.replace(/(^|[\s(])(\p{L})\s*[/\-]\s*(\p{L})(?=$|[\s/\-,;)])/gu, '$1$2$3');
  return t
    .replace(/[.:;_*"«»]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
// the same, with / - , & + as spaces: the comparison key of a phrase
export const phraseKey = (s: unknown): string =>
  normText(s)
    .replace(/[/\-,&+()]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

// ------------------------------------------------------------------ inflection
// All forms a word can take for the number and gender endings of Greek nouns/adjectives (the written name is always one of them).
const ENDS: [string, string[]][] = [
  ['ΕΑΣ', ['ΕΑΣ', 'ΕΙΣ']],
  ['ΕΙΣ', ['ΕΙΣ', 'ΕΑΣ']],
  ['ΙΑΣ', ['ΙΑΣ', 'ΙΕΣ']],
  ['ΑΣ', ['ΑΣ', 'ΕΣ']],
  ['ΗΣ', ['ΗΣ', 'ΕΣ']],
  ['ΟΣ', ['ΟΣ', 'ΟΙ', 'Η', 'ΕΣ', 'Ο', 'Α']],
  ['ΟΙ', ['ΟΙ', 'ΟΣ', 'Η', 'ΕΣ', 'Ο', 'Α']],
  ['ΕΙΑ', ['ΕΙΑ', 'ΕΙΟ']],
  ['ΕΙΟ', ['ΕΙΟ', 'ΕΙΑ']],
  ['ΙΑ', ['ΙΑ', 'ΙΕΣ']],
  ['ΙΕΣ', ['ΙΕΣ', 'ΙΑ', 'ΙΑΣ']],
  ['ΕΣ', ['ΕΣ', 'ΑΣ', 'ΗΣ', 'Η', 'Α']],
  ['Η', ['Η', 'ΕΣ', 'ΟΣ', 'Ο']],
  ['Α', ['Α', 'ΕΣ', 'Ο']],
  ['Ο', ['Ο', 'Α', 'ΟΣ', 'Η']],
  ['Ι', ['Ι', 'ΙΑ']],
];
const wordForms = (w: string): string[] => {
  if (w.length < 4 || /\d/.test(w)) return [w];
  const out = new Set<string>([w]);
  for (const [e, subs] of ENDS)
    if (w.endsWith(e) && w.length - e.length >= 2) {
      const stem = w.slice(0, -e.length);
      for (const s of subs) out.add(stem + s);
      break;
    }
  // participles (ΤΟΠΟΘΕΤΗΜΕΝΟΙ ...) also in the genitive plural
  if (/ΜΕΝ(ΟΙ|ΟΣ|Η|ΕΣ|Α|Ο|ΩΝ)$/.test(w)) {
    const stem = w.replace(/(ΟΙ|ΟΣ|Η|ΕΣ|Α|Ο|ΩΝ)$/, '');
    for (const s of ['ΟΙ', 'ΟΣ', 'Η', 'ΕΣ', 'Α', 'Ο', 'ΩΝ']) out.add(stem + s);
  }
  return [...out];
};
export function phraseForms(key: string): string[] {
  const words = key.split(' ');
  const sets = words.map(wordForms);
  let out: string[][] = [[]];
  for (const s of sets) {
    const next: string[][] = [];
    for (const o of out) for (const f of s) next.push([...o, f]);
    out = next;
    if (out.length > 48) out = out.slice(0, 48);
  }
  return out.map((x) => x.join(' '));
}

// ------------------------------------------------------------------ edit distance (Damerau, bounded)
export function editDistance(a: string, b: string, max: number): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const n = a.length,
    m = b.length;
  let p2: number[] = [],
    p1 = Array.from({ length: m + 1 }, (_, j) => j);
  for (let i = 1; i <= n; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= m; j++) {
      let v = Math.min(p1[j] + 1, cur[j - 1] + 1, p1[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
      cur.push(v);
      if (v < best) best = v;
    }
    if (best > max) return max + 1;
    p2 = p1;
    p1 = cur;
  }
  return p1[m];
}

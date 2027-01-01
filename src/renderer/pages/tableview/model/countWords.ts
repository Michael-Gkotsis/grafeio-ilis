// The words at the left of the dock: what the lines of the table are and how many.
//
// Purpose: `countWords(def, answer)` = «31 μέρες», «139 στρατιώτες», «4 γραφεία και 1 δική μου γραμμή».
// Does NOT: count anything the answer does not say.
// Owner layer: renderer/pages/tableview (pure).
// Covering test: test/tableview-view.test.ts.
import { isOwnKey, cmpWords, thingCount, type TableAnswer, type TableDef } from '../../../../core/tableview';

/** The three choices of «Μετράνε»; `soldiers` = no `count` in the definition. */
export const COUNT_WORDS = { soldiers: 'Στρατιώτες', cadre: 'Στελέχη', all: 'Όλοι' } as const;

export const soldiers = (n: number): string => n + (n === 1 ? ' στρατιώτης' : ' στρατιώτες');

/** True for «Μόνο οι ομάδες» of a thing: each row is a group. */
export const folded = (def: TableDef): boolean => def.row.by === 'thing' && !!def.row.fold;

/** What the filters and the hidden rows left out: «21 από 139 στρατιώτες · 2 κρυμμένοι με το χέρι». */
function shownWords(def: TableDef, a: TableAnswer, all: string): string {
  const s = a.shown!;
  // why the words of `n`: «137 στρατιώτες · 2 κρυμμένοι», unless a filter also left some out
  const n = s.n + s.hidden < s.of ? s.n + ' από ' + all : wordsOf(def, s.n, a.officeWords);
  if (!s.hidden) return n;
  const person = def.row.by === 'person';
  const one = person ? '1 κρυμμένος' : '1 γραμμή κρυμμένη';
  const many = s.hidden + (person ? ' κρυμμένοι' : ' γραμμές κρυμμένες');
  return n + ' · ' + (s.hidden === 1 ? one : many) + ' με το χέρι';
}

/** «1 δική μου γραμμή»; in a turned table the user sees it as a column. */
function mineWords(def: TableDef, n: number): string {
  const [one, many] = def.turned ? ['δική μου στήλη', 'δικές μου στήλες'] : ['δική μου γραμμή', 'δικές μου γραμμές'];
  return n ? n + ' ' + (n === 1 ? one : many) : '';
}

/** «31 μέρες», «139 στρατιώτες», «4 γραφεία και 1 δική μου γραμμή» at the left of the dock. */
export function countWords(def: TableDef, a: TableAnswer): string {
  return [lineWords(def, a), mineWords(def, a.ownRows?.length ?? 0)].filter(Boolean).join(' και ');
}

function lineWords(def: TableDef, a: TableAnswer): string {
  // the own office in a comparison is one of the things: the noun of the offices below would not fit it
  if (def.cmp) return cmpWords(def, a.rows.some((r) => r.self) ? undefined : a.officeWords);
  // a tree of offices counts its first level; «Μόνο …» is a part of the chosen office, not one more
  const offices = def.row.by === 'office' ? a.officeWords : undefined;
  // the own office is a line but not an office below, so it is not counted as one
  const lines = a.rows.filter(
    (r) => r.kind === 'row' && !r.depth && !r.self && !r.extra && !(offices && r.key.startsWith('only:')),
  );
  // group lines only: the count is of the records in them, not of the lines
  const n = folded(def) ? lines.reduce((t, r) => t + (r.n ?? 0), 0) : lines.length;
  const b = a.self && a.shown ? { ...a, shown: belowOnly(a.shown, a.self) } : a;
  const words = wordsOf(def, b.shown ? b.shown.of : n, offices);
  if (!b.shown) return words;
  return folded(def) ? foldedWords(def, b, words) : shownWords(def, b, words);
}

/** The counts of the filters without the line of the own office. */
function belowOnly(s: NonNullable<TableAnswer['shown']>, own: NonNullable<TableAnswer['self']>) {
  return { n: s.n - (own === 'shown' ? 1 : 0), of: s.of - 1, hidden: s.hidden - (own === 'hidden' ? 1 : 0) };
}

/** «10 από 14 όπλα · 1 γραμμή κρυμμένη με το χέρι»: here the hidden ones are group lines, not records. */
function foldedWords(def: TableDef, a: TableAnswer, all: string): string {
  const s = a.shown!;
  const n = s.n < s.of ? s.n + ' από ' + all : wordsOf(def, s.n);
  if (!s.hidden) return n;
  return n + ' · ' + (s.hidden === 1 ? '1 γραμμή κρυμμένη' : s.hidden + ' γραμμές κρυμμένες') + ' με το χέρι';
}

function wordsOf(def: TableDef, n: number, offices?: [string, string]): string {
  const word = (one: string, many: string) => n + ' ' + (n === 1 ? one : many);
  const row = def.row;
  if (row.by === 'day')
    return row.step === 'week'
      ? word('εβδομάδα', 'εβδομάδες')
      : row.step === 'month'
        ? word('μήνας', 'μήνες')
        : word('μέρα', 'μέρες');
  if (row.by === 'person') return soldiers(n);
  // one office has nothing to count
  if (row.by === 'office') return offices ? word(...offices) : n > 1 ? word('γραφείο', 'γραφεία') : '';
  if (row.by === 'thing') return thingCount(row.of, n);
  // the lines of an own field: «4 γραμμές»
  if (isOwnKey(row.key)) return word('γραμμή', 'γραμμές');
  return {
    room: word('θάλαμος', 'θάλαμοι'),
    platoon: word('ουλαμός', 'ουλαμοί'),
    rank: word('βαθμός', 'βαθμοί'),
    esso: word('ΕΣΣΟ', 'ΕΣΣΟ'),
    si: word('Σ.Ι.', 'Σ.Ι.'),
    eid: word('ειδικότητα', 'ειδικότητες'),
    spec: word('Ο/Σ', 'Ο/Σ'),
    post: word('πόστο', 'πόστα'),
    role: word('ρόλος', 'ρόλοι'),
  }[row.key];
}

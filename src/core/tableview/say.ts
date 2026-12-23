// The summary under the title of a table: at most three fixed sentences.
//
// Purpose: `sayOf(def, answer, cols)` = sentences as parts; a part with `b` is bold (a number or a name).
// Does NOT: judge (no «καλό»/«κακό»), compare with another period or say anything about missing data.
// Owner layer: core/tableview (pure).
// Why: the page says the same facts the table has, in the same words every time.
// Covering test: test/tableview-run.test.ts.
import { MONTHS } from '../lib/dates';
import { narrows } from './filter';
import { fmtNum } from './fmt';
import type { ColText, TableAnswer, TableDef, TRow } from './types';

/** A piece of a sentence. */
export interface SayPart {
  t: string;
  b?: true;
}
export type Sentence = SayPart[];

const text = (t: string): SayPart => ({ t });
const bold = (t: string): SayPart => ({ t, b: true });

/** The earliest day of some day rows (their key is the ISO day): a sorted table does not list them in date order. */
const earliest = (rows: TRow[]): TRow => rows.reduce((a, b) => (b.key < a.key ? b : a));

const columnAt = (def: TableDef, id: string) => def.cols.indexOf(id);
const numberAt = (r: TRow, i: number): number | null =>
  typeof r.cells[i] === 'number' ? (r.cells[i] as number) : null;

/** The period in words after a verb: «τον Δεκέμβριο», else «στο διάστημα». */
function periodWords(def: TableDef, a: TableAnswer): string {
  if (def.period.k !== 'month') return 'στο διάστημα';
  return 'τον ' + MONTHS[+a.from.slice(5, 7) - 1].slice(0, -1);
}

/** «Σήμερα: 137 παρόντες από 139, 2 απόντες, 96 ελεύθεροι». */
function todaySentence(def: TableDef, a: TableAnswer): Sentence | null {
  const n = a.todayNums;
  if (!n || columnAt(def, 'str.present') < 0) return null;
  const one = (v: number, s: string, p: string) => [bold(fmtNum(v)), text(' ' + (v === 1 ? s : p))];
  return [
    text('Σήμερα: '),
    ...one(n.present, 'παρών', 'παρόντες'),
    text(' από '),
    bold(fmtNum(n.total)),
    ...(columnAt(def, 'str.away') >= 0 ? [text(', '), ...one(n.away, 'απών', 'απόντες')] : []),
    ...(columnAt(def, 'str.free') >= 0 ? [text(', '), ...one(n.free, 'ελεύθερος', 'ελεύθεροι')] : []),
  ];
}

const HIGHEST: [string, string][] = [
  ['duty.empty', 'Περισσότερες κενές θέσεις'],
  ['cat.abs', 'Περισσότεροι σε άδεια'],
];

/** «Περισσότερες κενές θέσεις: Πέμ 31/12 (6)», or «…: 2, σε 7 μέρες (πρώτη Κυρ 20/12)» when days share it. */
function highestSentence(def: TableDef, a: TableAnswer, id: string, head: string): Sentence | null {
  // a day with no duties yet has every seat empty: it is not the day with the most empty seats
  const skip = id === 'duty.empty';
  const i = columnAt(def, id);
  if (i < 0) return null;
  const rows = a.rows.filter((r) => r.kind === 'row' && numberAt(r, i) !== null && !(skip && r.unplanned));
  if (rows.length < 3) return null;
  const values = rows.map((r) => numberAt(r, i)!);
  const max = Math.max(...values);
  if (max === Math.min(...values) || max === 0) return null;
  const top = rows.filter((r) => numberAt(r, i) === max);
  const first = bold(earliest(top).label);
  if (top.length === 1) return [text(head + ': '), first, text(' ('), bold(fmtNum(max)), text(')')];
  // several days share the number: the number first, then how many days, so it does not read as a count of soldiers
  return [
    text(head + ': '),
    bold(fmtNum(max)),
    text(', σε '),
    bold(fmtNum(top.length)),
    text(' μέρες (πρώτη '),
    first,
    text(')'),
  ];
}

/** «9 μέρες δεν έχουν ακόμα υπηρεσίες, η πρώτη είναι Τετ 23/12», when the table shows the empty seats. */
function unplannedSentence(def: TableDef, a: TableAnswer): Sentence | null {
  if (columnAt(def, 'duty.empty') < 0) return null;
  const days = a.rows.filter((r) => r.unplanned);
  if (!days.length) return null;
  const first = earliest(days).label;
  if (days.length === 1) return [text('Η '), bold(first), text(' δεν έχει ακόμα υπηρεσίες')];
  return [bold(fmtNum(days.length)), text(' μέρες δεν έχουν ακόμα υπηρεσίες, η πρώτη είναι '), bold(first)];
}

function dutyPeople(def: TableDef, a: TableAnswer): (Sentence | null)[] {
  const i = columnAt(def, 'pd.duty');
  if (i < 0) return [];
  const rows = a.rows.filter((r) => r.kind === 'row' && numberAt(r, i) !== null);
  if (rows.length < 3) return [];
  const values = rows.map((r) => numberAt(r, i)!);
  const max = Math.max(...values);
  let top: Sentence | null = null;
  if (max !== Math.min(...values) && max > 0) {
    const best = rows.filter((r) => numberAt(r, i) === max);
    top = [
      text('Περισσότερες υπηρεσίες: '),
      bold((best[0].short ?? best[0].label) + (best[0].room ? ' (' + best[0].room + ')' : '')),
      ...(best.length > 1 ? [text(' και ' + (best.length - 1) + ' ακόμα')] : []),
      text(' με '),
      bold(fmtNum(max)),
      ...(a.mean !== undefined ? [text('. Μέσος όρος '), bold(fmtNum(a.mean, 1))] : []),
    ];
  }
  // a man with «Καμία υπηρεσία» has no «Διαφορά»: with that column the count leaves him out
  const diffAt = columnAt(def, 'pd.diff');
  const none = rows.filter((r) => numberAt(r, i) === 0 && (diffAt < 0 || r.cells[diffAt] !== null)).length;
  return [top, none ? noneSentence(def, a, none) : null];
}

const noneSentence = (def: TableDef, a: TableAnswer, n: number): Sentence => [
  bold(fmtNum(n)),
  text((n === 1 ? ' στρατιώτης δεν έχει υπηρεσία ' : ' στρατιώτες δεν έχουν υπηρεσία ') + periodWords(def, a)),
];

const GROUP_WORDS: Partial<Record<string, { one: string; many: string }>> = {
  room: { one: 'Ο ', many: 'οι άλλοι θάλαμοι' },
  platoon: { one: 'Ο ', many: 'οι άλλοι ουλαμοί' },
};

/** The one group far from the rest, or the highest and the lowest of «Υπηρεσίες ανά άτομο». */
function groupSentence(def: TableDef, a: TableAnswer): Sentence | null {
  const i = columnAt(def, 'pd.per');
  if (i < 0 || def.row.by !== 'group') return null;
  const rows = a.rows
    .filter((r) => r.kind === 'row' && numberAt(r, i) !== null)
    .sort((x, y) => numberAt(x, i)! - numberAt(y, i)!);
  if (rows.length < 3) return null;
  const v = rows.map((r) => numberAt(r, i)!);
  const last = v.length - 1;
  if (fmtNum(v[0], 1) === fmtNum(v[last], 1)) return null;
  const words = GROUP_WORDS[def.row.key];
  const outHigh = v[last] - v[last - 1] > v[last - 1] - v[0];
  const outLow = v[1] - v[0] > v[last] - v[1];
  if (words && (outHigh || outLow)) {
    const [odd, lo, hi] = outHigh ? [rows[last], v[0], v[last - 1]] : [rows[0], v[1], v[last]];
    return [
      text(words.one),
      bold(odd.label),
      text(' έχει '),
      bold(fmtNum(numberAt(odd, i)!, 1)),
      text(' υπηρεσίες ανά άτομο· ' + words.many + ' από '),
      bold(fmtNum(lo, 1)),
      text(' ως '),
      bold(fmtNum(hi, 1)),
    ];
  }
  return [
    text('Περισσότερες υπηρεσίες ανά άτομο: '),
    bold(rows[last].label),
    text(' ('),
    bold(fmtNum(v[last], 1)),
    text('). Λιγότερες: '),
    bold(rows[0].label),
    text(' ('),
    bold(fmtNum(v[0], 1)),
    text(')'),
  ];
}

const PASS_WORDS = { person: 'στρατιώτες', day: 'μέρες', group: 'γραμμές', office: 'γραμμές' };

/**
 * «21 από 139 στρατιώτες περνούν τα φίλτρα»: the only sentence of a filtered table. A table of days or of offices
 * drops rows only by `rows` (`who` leaves every day and office in), so without `rows` it says nothing.
 */
function filterSentence(def: TableDef, a: TableAnswer): Sentence[] {
  const byRows = def.row.by === 'day' || def.row.by === 'office';
  if (!a.shown || !(byRows ? def.rows?.length : def.who?.length || def.rows?.length)) return [];
  const n = a.shown.n + a.shown.hidden;
  const verb = n === 1 ? ' περνά τα φίλτρα' : ' περνούν τα φίλτρα';
  return [[bold(fmtNum(n)), text(' από '), bold(fmtNum(a.shown.of)), text(' ' + PASS_WORDS[def.row.by as keyof typeof PASS_WORDS] + verb)]];
}

/** At most three sentences about the table; none when no fixed form applies. */
export function sayOf(def: TableDef, answer: TableAnswer, cols: ColText[]): Sentence[] {
  // the lines under a line of offices are parts of it: a sentence is about the first level
  const a = answer.officeWords ? { ...answer, rows: answer.rows.filter((r) => !r.depth) } : answer;
  // A table of things (cadre, weapons…) has no fixed sentence.
  if (def.row.by === 'thing') return [];
  if (narrows(def)) return filterSentence(def, a);
  const has = (id: string) => cols.some((c) => c.id === id);
  const list: (Sentence | null)[] =
    def.row.by === 'day'
      ? [
          todaySentence(def, a),
          unplannedSentence(def, a),
          ...HIGHEST.filter(([id]) => has(id)).map(([id, head]) => highestSentence(def, a, id, head)),
        ]
      : def.row.by === 'person'
        ? dutyPeople(def, a)
        : [groupSentence(def, a)];
  return list.filter((s): s is Sentence => !!s).slice(0, 3);
}

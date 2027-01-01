// Έντυπα › form page, «Στήλες»: the words of a column row, the groups of the list «+ Πρόσθεσε στήλη», and where a
// column of the open table is on the paper.
// Purpose: `colGroups`, `fieldName`, `fieldHint`, `colShows`, `widthWord`, `colsCount`, `addedText`, `colLetter`,
//   `headsOf`, `paperQuery`, `paperCol`, `paperColAt`.
// Does NOT: know the fields of a kind (core/reports `FIELDS`), change the columns (ui/build/ColsEditor.tsx) or read
//   the picture (ui/Preview.tsx gives the cells).
// Owner layer: renderer/pages/reports. Why: the picture of main has only cell addresses, so the column on the paper is
//   found by the headings of the table; plain rules, so a test can read them without a screen.
// Covering test: test/reports-col-rows.test.ts.
import { FIELDS, fieldOf, type BuildCol, type BuildOpts, type FieldDef, type RepKind } from '../../../../shared/reports';
import { isOwnKey } from '../../../../core/reports/ownCols';
import type { Settings } from '../../../../core/model/settings';
import { fieldShown, sayCadre, shortNamed } from './repShown';
import { X_KEY } from '../../../../core/reports/xKey';

/** The most columns a table takes. */
export const MAX_COLS = 16;

type GroupId = 'row' | 'who' | 'pers' | 'day' | 'wpn' | 'hand';
const KEYS: Record<Exclude<GroupId, 'who'>, string> = {
  row: 'stype from to days note by reason on seat code block hours armed mreason mout minr min mnote',
  pers: 'phone momPhone dadPhone matro resid email relEmail blood iban amka afm religion csex notes',
  day: 'dcode absent areason aret status smed sabs spun sother sout duty cduty cleave capal',
  wpn: 'weapon wtype rack wpos inout',
  hand: 'col blank text combo',
};
const GROUP_OF = new Map<string, GroupId>(
  (Object.keys(KEYS) as Exclude<GroupId, 'who'>[]).flatMap((g) => KEYS[g].split(' ').map((k) => [k, g] as const)),
);
// the group of the row itself has the name of what a row is
const ROW_TITLE: Partial<Record<RepKind, string>> = {
  status: 'Η κατάσταση',
  duty: 'Η θέση υπηρεσίας',
  wmove: 'Η κίνηση του όπλου',
};
const TITLES: Record<GroupId, string> = {
  row: 'Η γραμμή',
  who: 'Ποιος είναι',
  pers: 'Επικοινωνία και προσωπικά',
  day: 'Τι κάνει τη μέρα',
  wpn: 'Οπλισμός',
  hand: 'Για γράψιμο με το χέρι',
};
const ORDER: GroupId[] = ['row', 'who', 'pers', 'day', 'wpn', 'hand'];
// the names of the columns the user writes himself
const OWN_NAMES: Record<string, string> = {
  col: 'Δική μου στήλη',
  blank: 'Κενή στήλη',
  text: 'Δικό μου κείμενο…',
  combo: 'Δύο στοιχεία μαζί…',
};
const OWN_SHOWS: Record<string, string> = {
  aa: 'Αύξων αριθμός',
  col: 'Δικά σου κελιά',
  blank: 'Κενή στήλη, για γράψιμο με το χέρι',
  combo: 'Δύο στοιχεία μαζί',
};

type Hide = Pick<Settings, 'hide'>;

/** A field of the list «+ Πρόσθεσε στήλη»: its key, its short name and the help text of its long name. */
export interface FieldChoice {
  k: string;
  name: string;
  hint: string;
}
/** A group of that list. */
export interface FieldGroup {
  id: string;
  title: string;
  fields: FieldChoice[];
}

// a field only a cadre member has, in a «Κενός πίνακας» (it has the fields of both)
const cadreOnly = (kind: RepKind, k: string) =>
  kind === 'blank' && FIELDS.cadre.some((f) => f.k === k) && !FIELDS.people.some((f) => f.k === k);

/** The short name of a field: its name in the list without the text in the brackets. */
export function fieldName(kind: RepKind, k: string, own: readonly FieldDef[] = [], st: Hide = {}): string {
  if (OWN_NAMES[k]) return OWN_NAMES[k];
  if (isOwnKey(k)) return own.find((f) => f.k === k)?.label || 'Δικό μου πεδίο (δεν υπάρχει πια)'; // L3.8
  // a column of a table of records: the caller gives the columns of the thing as `own`
  const rec = k.startsWith(X_KEY) && own.find((f) => f.k === k)?.label;
  if (rec) return rec;
  const label = fieldOf(kind, k)?.label || k;
  const cut = label.indexOf(' (');
  return (cut > 0 ? label.slice(0, cut) : label) + (cadreOnly(kind, k) && sayCadre(st) ? ' (στελέχους)' : '');
}

/** The text in the brackets of the name of a field ('' when it has none). */
export function fieldHint(kind: RepKind, k: string, st: Hide = {}): string {
  const label = shortNamed(st, fieldOf(kind, k)?.label || '');
  const m = /\((.+)\)\s*$/.exec(label);
  return m ? m[1] : '';
}

const lower = (s: string) => s.toLowerCase();
// the columns the user writes himself, in the order of `KEYS.hand` (the plain one first)
const HAND = KEYS.hand.split(' ');
const byHand = <T extends { k: string }>(fs: T[]) => [...fs].sort((a, b) => HAND.indexOf(a.k) - HAND.indexOf(b.k));

/**
 * The fields of a kind in groups, in the order of the list. `q` keeps the fields whose name, help text or heading
 * has it. Every field of the kind is in exactly one group. A «Κενός πίνακας» has its own columns first.
 */
export function colGroups(kind: RepKind, q = '', own: readonly FieldDef[] = [], st: Hide = {}): FieldGroup[] {
  const t = lower(q.trim());
  const order = kind === 'blank' ? (['hand', ...ORDER.filter((g) => g !== 'hand')] as GroupId[]) : ORDER;
  return order
    .map((g) => ({
      id: g,
      title: g === 'row' ? ROW_TITLE[kind] || TITLES.row : TITLES[g],
      fields: (g === 'hand' ? byHand(FIELDS[kind]) : FIELDS[kind])
        .filter((f) => (GROUP_OF.get(f.k) || 'who') === g && fieldShown(st, kind, f.k))
        .map((f) => ({ k: f.k, name: fieldName(kind, f.k, [], st), hint: fieldHint(kind, f.k, st), head: f.head }))
        .filter((f) => !t || [f.name, f.hint, f.head].some((x) => lower(x).includes(t)))
        .map(({ k, name, hint }) => ({ k, name, hint })),
    }))
    .map((g): FieldGroup => g)
    .concat(
      own.length
        ? [{ id: 'own', title: 'Δικά μου πεδία', fields: own.map((f) => ({ k: f.k, name: f.label, hint: '' })) }]
        : [],
    )
    .map((g) => (g.id === 'own' && t ? { ...g, fields: g.fields.filter((f) => lower(f.name).includes(t)) } : g))
    .filter((g) => g.fields.length);
}

/** What a column shows, in words (the second line of its row). */
export function colShows(
  kind: RepKind,
  c: Pick<BuildCol, 'f' | 'text'>,
  own: readonly FieldDef[] = [],
  st: Hide = {},
): string {
  if (c.f === 'text')
    return c.text?.trim() ? 'Το ίδιο κείμενο σε κάθε γραμμή: «' + c.text.trim() + '»' : 'Δικό σου κείμενο';
  return OWN_SHOWS[c.f] || fieldName(kind, c.f, own, st);
}

/** The width of a column in a word. */
export const widthWord = (w: BuildCol['w']) => ({ narrow: 'στενή', auto: 'κανονική', wide: 'φαρδιά' })[w];

/** «6 στήλες. Χωράνε ως 16.» */
export const colsCount = (n: number) =>
  (n === 1 ? '1 στήλη' : n + ' στήλες') + (n >= MAX_COLS ? '. Δεν χωράει άλλη.' : '. Χωράνε ως ' + MAX_COLS + '.');

/** The line under the list after a press: «Έβαλες «Τηλέφωνο». Τώρα 7 στήλες.» */
export const addedText = (name: string, n: number) =>
  'Έβαλες «' + name.replace(/…$/, '') + '». Τώρα ' + (n === 1 ? '1 στήλη.' : n + ' στήλες.');

/** The letter of the column i (0 = A). */
export const colLetter = (i: number) => String.fromCharCode(65 + i);

/** The heading of each column of a table as the Excel gets it (a column with no heading takes that of its field). */
export const headsOf = (kind: RepKind, cols: BuildCol[]) =>
  cols.map((c) => (c.h || fieldOf(kind, c.f)?.head || '').trim());

/** A cell of the picture: its address («D5») and its text. */
export interface PaperCell {
  a: string;
  t: string;
}
/** Which column of the paper is wanted: the headings of its table, which table with these headings, the column. */
export interface PaperQuery {
  heads: string[];
  /** 0 = the first table with these headings on the paper. */
  nth: number;
  /** The column of the table from 0; -1 = none (the paper only answers clicks). */
  i: number;
  /** How many rows of people the table shows. */
  shown: number;
}

// headings are compared with no accents and no small letters: the Excel has them in capitals, an ordinal keeps «2η»
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
const split = (a: string) => ({ col: a.replace(/\d+$/, ''), row: +a.replace(/^[A-Z]+/, '') });

// the heading cells of the wanted table: the row of the paper that has these headings side by side
function headCells(rows: PaperCell[][], q: PaperQuery): PaperCell[] | null {
  const want = q.heads.map(norm);
  if (!want.some(Boolean)) return null;
  const seen = new Set<string>();
  const hits = rows.flatMap((row) => {
    const k = row.findIndex((_, j) => j + want.length <= row.length && want.every((w, i) => norm(row[j + i].t) === w));
    // the heading row of a table repeats on every page with the same address: it counts once
    if (k < 0 || seen.has(row[k].a)) return [];
    seen.add(row[k].a);
    return [row.slice(k, k + want.length)];
  });
  return hits[q.nth] || null;
}

/** The addresses of the column `q.i` on the paper (its heading first); nothing when the table is not found. */
export function paperCol(rows: PaperCell[][], q: PaperQuery): string[] {
  const cell = q.i < 0 ? undefined : headCells(rows, q)?.[q.i];
  if (!cell) return [];
  const { col, row } = split(cell.a);
  return [cell.a, ...Array.from({ length: Math.max(0, q.shown) }, (_, n) => col + (row + 1 + n))];
}

/** The column of the open table that the cell `addr` of the paper belongs to; -1 = the cell is not in the table. */
export function paperColAt(rows: PaperCell[][], q: PaperQuery, addr: string): number {
  const cells = headCells(rows, q);
  if (!cells) return -1;
  const at = split(addr);
  const top = split(cells[0].a).row;
  if (at.row < top || at.row > top + Math.max(0, q.shown)) return -1;
  return cells.findIndex((c) => split(c.a).col === at.col);
}

/**
 * The question for the paper on «Στήλες»: the table `ti` of a form the app makes (0 = the first) and its column `i`.
 * `shown` = the rows of each table in the picture. Nothing for a table with no heading row.
 */
export function paperQuery(o: BuildOpts, kind: RepKind, ti: number, i: number, shown: number[]): PaperQuery | null {
  const tables = [
    { kind, cols: o.cols, nohead: o.nohead },
    ...(o.more || []).map((t) => ({ kind: t.kind, cols: t.cols, nohead: t.nohead })),
  ];
  const t = tables[ti];
  if (!t || t.nohead) return null;
  const key = (x: (typeof tables)[number]) => headsOf(x.kind, x.cols).map(norm).join('\u0001');
  const mine = key(t);
  const nth = tables.slice(0, ti).filter((x) => !x.nohead && key(x) === mine).length;
  return { heads: headsOf(t.kind, t.cols), nth, i, shown: shown[ti] ?? 0 };
}

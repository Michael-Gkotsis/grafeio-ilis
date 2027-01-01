// Quick add of soldiers: an Excel-like table, paste of many rows, check for duplicates before adding.
//
// Purpose: the rows of the table (`QaRow`, `emptyRow`, `carryOf`, `isFilled`), `toNewPerson` (a row as a new soldier),
//   `checkRows` (what is wrong on each row) and `parsePaste` (paste from Excel or Word); own fields add optional columns.
// Does NOT: save anything: the screen sends the rows as the `addPeople` command (core/commands).
// Owner layer: core/people (pure: no fs, no Electron, no React); imports core/lib, core/model, core/excel-in and the
//   command types.
// Why: Michael, 19/10: in the Νέα ΕΣΣΟ the sergeant adds «τον ένα στρατιώτη μετά τον άλλον» without saving each time.
//   It lives in core/people, next to `personKey`, which it shares with the commands: the quick add depends on the
//   key, never the commands on the quick add.
// Covering tests: test/quick-add.test.ts.
import { HEADERS } from '../excel-in/roster';
import { norm, upperKey } from '../lib/text';
import type { OwnField } from '../model/ownField';
import type { OwnNew } from '../commands/ownFieldCmds';
import { readTyped } from './ownEntry';
import { ownKey } from './ownExcel';
import { personKey } from './personKey';
import { FKEYS, normFamily } from './personal';
import type { NewPerson } from '../commands/types';
import type { Person } from '../model/person';

/** The columns of the quick-add table, in screen order. */
export const QA_COLS = ['rank', 'spec', 'last', 'first', 'father', 'asm', 'phone', 'room', 'si', 'matro', 'resid', 'momPhone', 'dadPhone'] as const;
/** The key of a column of the quick-add table. */
export type QaKey = (typeof QA_COLS)[number];
/** One row of the quick-add table: every cell is text. `own` = the cells of the own fields, by field id (optional). */
export type QaRow = Record<QaKey, string> & { own?: Record<string, string> };
/** The key of the column of an own field, after the fixed columns (`ownKey` of ownExcel). */
export type QaOwnKey = `of:${string}`;
/** A cell of the row: a fixed column, or the column of an own field. */
export const qaCell = (r: Partial<QaRow>, k: QaKey | QaOwnKey): string =>
  k.startsWith('of:') ? String(r.own?.[k.slice(3)] ?? '') : (r[k as QaKey] ?? '');
/** they come the same as the row above */
export const CARRY: QaKey[] = ['rank', 'spec', 'room'];

/** Σ.Ι. Ι1 on every new row (Michael, 19/10), not from the one above: most are Ι1 */
export const emptyRow = (carry: Partial<QaRow> = {}): QaRow => ({
  rank: '',
  spec: '',
  last: '',
  first: '',
  father: '',
  asm: '',
  phone: '',
  room: '',
  si: 'Ι1',
  matro: '',
  resid: '',
  momPhone: '',
  dadPhone: '',
  ...carry,
});
/** The cells a new row takes from the row above (`CARRY`). */
export const carryOf = (r: QaRow): Partial<QaRow> => Object.fromEntries(CARRY.map((k) => [k, r[k]]));
/** row with a soldier: whatever does not come from above */
export const isFilled = (r: QaRow) =>
  !!(r.last.trim() || r.first.trim() || r.father.trim() || r.asm.trim() || r.phone.trim()) ||
  // why: a typed own value must not leave the draft without a word
  Object.values(r.own ?? {}).some((v) => String(v).trim());

const clean = (v: string) => v.replace(/\s+/g, ' ').trim();
const asmOf = (v: string) => v.replace(/\s/g, '');
// «3», «Θ3», «3ος» → 3
const roomOf = (v: string) => {
  const m = /\d+/.exec(v);
  return m && +m[0] > 0 ? +m[0] : null;
};

/** The own values of a row, and the first cell that cannot be read («Όνομα: λόγος»). */
function ownOfRow(r: QaRow, fields: readonly OwnField[]): { own?: OwnNew; error?: string } {
  const vals: Record<string, string> = {};
  const add: Record<string, string[]> = {};
  for (const f of fields) {
    const got = readTyped(f, qaCell(r, ownKey(f.id) as QaOwnKey));
    if (got.error !== undefined) return { error: '«' + f.name + '»: ' + got.error };
    if (got.v) vals[f.id] = got.v;
    if (got.add) add[f.id] = got.add;
  }
  if (!Object.keys(vals).length) return {};
  return { own: { vals, ...(Object.keys(add).length ? { add } : {}) } };
}

/**
 * A row as a new soldier for the `addPeople` command (`essos` is the ΕΣΣΟ the sergeant is adding to).
 * @param extra unit mode: the date of entry, «Ήρθε από» and «Λόχος / Ίλη» for all rows
 */
export function toNewPerson(
  r: QaRow,
  essos: string,
  extra?: { inOn: string; came: string; sub?: string },
  fields: readonly OwnField[] = [],
): NewPerson & { own?: OwnNew } {
  const own = ownOfRow(r, fields).own;
  return {
    ...(own ? { own } : {}),
    ...(extra
      ? {
          inOn: extra.inOn,
          ...(clean(extra.came) ? { came: clean(extra.came) } : {}),
          ...(clean(extra.sub || '') ? { sub: clean(extra.sub!) } : {}),
        }
      : {}),
    rank: clean(r.rank),
    spec: clean(r.spec),
    last: clean(r.last),
    first: clean(r.first),
    father: clean(r.father),
    asm: asmOf(r.asm),
    phone: asmOf(r.phone),
    room: roomOf(r.room),
    si: clean(r.si),
    post: null,
    role: null,
    essos: clean(essos),
    attached: false,
    notes: '',
    // family fields (PR 2.31): only when written, so a row without them makes the same soldier as before
    ...Object.fromEntries(FKEYS.map((k) => [k, normFamily(k, r[k])]).filter(([, v]) => v)),
  };
}

/**
 * What is wrong on each row (null = fine or empty): missing last/first name, same ΑΣΜ or full name and father name
 * as someone that exists or as a row above
 */
export function checkRows(
  people: Person[],
  rows: QaRow[],
  fields: readonly OwnField[] = [],
): (string | null)[] {
  const byAsm = new Map<string, Person>();
  const byKey = new Map<string, Person>();
  for (const p of people) {
    if (p.asm) byAsm.set(p.asm, p);
    byKey.set(personKey(p), p);
  }
  const gAsm = new Map<string, number>();
  const gKey = new Map<string, number>();
  return rows.map((r, i) => {
    if (!isFilled(r)) return null;
    const last = clean(r.last),
      first = clean(r.first);
    if (!last && !first) return 'Λείπουν επώνυμο και όνομα';
    if (/\d/.test(last) || /\d/.test(first)) return 'Το επώνυμο ή το όνομα έχει ψηφία: έλεγξε τις στήλες';
    if (!last) return 'Λείπει το επώνυμο';
    if (!first) return 'Λείπει το όνομα';
    const asm = asmOf(r.asm);
    const key = personKey({ last, first, father: clean(r.father) });
    const tw = (asm && byAsm.get(asm)) || byKey.get(key);
    const err = tw
      ? 'Υπάρχει ήδη' +
        (tw.asm && tw.asm === asm ? ' με ΑΣΜ ' + asm + ': ' : ': ') +
        tw.last +
        ' ' +
        tw.first +
        (tw.active ? '' : ' (εκτός δύναμης)')
      : asm && gAsm.has(asm)
        ? 'Ίδιο ΑΣΜ με τη γραμμή ' + (gAsm.get(asm)! + 1)
        : gKey.has(key)
          ? 'Ίδιος με τη γραμμή ' + (gKey.get(key)! + 1)
          : null;
    if (asm && !gAsm.has(asm)) gAsm.set(asm, i);
    if (!gKey.has(key)) gKey.set(key, i);
    return err ?? ownOfRow(r, fields).error ?? null;
  });
}

/**
 * Paste from Excel or Word (columns with Tab, rows with Enter). With a header row («Επώνυμο», «Όνομα»…) the columns
 * are found from their names, as in the roster import; otherwise they go in order from the cursor column. null:
 * plain text of one cell, which is pasted normally. `own` = the columns of own fields after the fixed ones, in order.
 */
export function parsePaste(
  text: string,
  startCol: number,
  own: readonly OwnField[] = [],
): Partial<QaRow>[] | null {
  if (!/[\t\n]/.test(text.replace(/\r?\n$/, ''))) return null;
  const lines = text
    .replace(/\r/g, '')
    .split('\n')
    .map((l) => l.split('\t').map(clean));
  while (lines.length && lines[lines.length - 1].every((c) => !c)) lines.pop();
  if (!lines.length) return null;
  return headedPaste(lines, own) ?? orderedPaste(lines, startCol, own);
}

/** A row from its cells by column key. */
function rowOf(cells: [QaKey | QaOwnKey, string][]): Partial<QaRow> {
  const own = cells.filter(([k, v]) => k.startsWith('of:') && v);
  return {
    ...Object.fromEntries(cells.filter(([k]) => !k.startsWith('of:'))),
    ...(own.length ? { own: Object.fromEntries(own.map(([k, v]) => [k.slice(3), v])) } : {}),
  };
}

/** A paste with headings in one of the first rows; null when there is none. */
function headedPaste(lines: string[][], own: readonly OwnField[]): Partial<QaRow>[] | null {
  for (let h = 0; h < Math.min(lines.length, 5); h++) {
    const cols: Partial<Record<QaKey | QaOwnKey, number>> = {};
    lines[h].forEach((v, c) => {
      const f = HEADERS.find(([, re]) => re.test(norm(v)))?.[0] as QaKey | undefined;
      if (f && (QA_COLS as readonly string[]).includes(f) && cols[f] == null) {
        cols[f] = c;
        return;
      }
      const mine = own.find((o) => upperKey(o.name) === upperKey(v));
      if (mine) cols[ownKey(mine.id) as QaOwnKey] ??= c;
    });
    if (cols.last == null || cols.first == null) continue;
    return lines
      .slice(h + 1)
      .map((l) => rowOf(Object.entries(cols).map(([k, c]) => [k as QaKey | QaOwnKey, l[c as number] || ''])))
      .filter((r) => r.last || r.first);
  }
  return null;
}

/** A paste with no headings: in order from the cursor column. */
function orderedPaste(lines: string[][], startCol: number, own: readonly OwnField[]): Partial<QaRow>[] {
  const all: (QaKey | QaOwnKey)[] = [...QA_COLS, ...own.map((f) => ownKey(f.id) as QaOwnKey)];
  // without headers: a first column Α/Α (1, 2, 3…) before the last name or the rank is not ours
  const aa =
    lines.every((l) => /^\d{1,3}\.?$/.test(l[0] || '')) &&
    startCol < QA_COLS.length &&
    QA_COLS[startCol] !== 'asm' &&
    QA_COLS[startCol] !== 'phone' &&
    QA_COLS[startCol] !== 'room';
  const rows = lines.map((l) => (aa ? l.slice(1) : l));
  // why: digits in the column of an own field stay there; they are not his ΑΣΜ or phone
  const kinds = columnKinds(rows).map((k, j) => (own.length && startCol + j >= QA_COLS.length ? null : k));
  // the columns that are the ΑΣΜ or the phone by their digits leave their place; the others go in order from the cursor
  const free = all.slice(startCol).filter((k) => !kinds.includes(k as QaKey));
  const keys = kinds.map((k) => k ?? free.shift());
  return rows
    .map((cells) => rowOf(cells.flatMap((v, j): [QaKey | QaOwnKey, string][] => (keys[j] ? [[keys[j]!, v]] : []))))
    .filter((r) => Object.values(r).some(Boolean));
}

/**
 * What a column of a paste with no headings is by its digits (P-252): 10 digits that start with 69 = the phone; 9 to 10
 * digits = the ΑΣΜ; anything else is null. Every filled cell of the column must fit.
 */
export function columnKinds(rows: string[][]): (QaKey | null)[] {
  const width = Math.max(0, ...rows.map((r) => r.length));
  return Array.from({ length: width }, (_, c) => {
    const cells = rows.map((r) => (r[c] || '').replace(/\s/g, '')).filter(Boolean);
    if (!cells.length) return null;
    if (cells.every((v) => /^69\d{8}$/.test(v))) return 'phone';
    return cells.every((v) => /^\d{9,10}$/.test(v)) ? 'asm' : null;
  }).map((k, i, all) => (k && all.indexOf(k) === i ? k : null)); // the first column of a kind wins
}

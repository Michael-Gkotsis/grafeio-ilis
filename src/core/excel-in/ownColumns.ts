// «Δικά μου πεδία» in the Δυναμολόγιο and in the Excel of the στελέχη: which row is whose, reading and writing.
//
// Purpose: `rosterOwn` (the values of the roster rows), `cadreOwn` (the same for the cadre sheet), `ownWrites` (the cells
//   of the own columns added to a writing plan) and `heldOwn` (what the file holds, for the memory of a sync).
// Does NOT: make a column, read or write a file, or decide what a cell says (core/people/ownExcel.ts).
// Owner layer: core/excel-in (pure: no fs, no Electron, no React).
// Why: the own columns are found by their heading at every read and write; the binding of the file does not keep them.
// Covering test: test/own-fields-excel.test.ts.
import { greekLook } from '../lib/latinNames';
import { norm, upperKey } from '../lib/text';
import type { SourceBinding } from '../model/bindings';
import type { CellValue } from '../model/cells';
import type { ImportRow } from '../model/importRow';
import type { OwnField } from '../model/ownField';
import type { AppState } from '../model/state';
import {
  cellPaper,
  ownHeads,
  ownKey,
  ownNote,
  ownReader,
  sameAsPaper,
  splitDesk,
  type OwnCol,
} from '../people/ownExcel';
import { typeOf } from '../people/ownTypes';
import { ownNum, ownPaper, ownValue } from '../people/ownValues';
import { cadreMatcher, identsOf } from './cadreMatch';
import { nameOf, parse, type Meta } from './cadreCols';
import type { CadresRead } from './cadreRead';
import { cellText } from './cellText';
import { makeMatcher } from './peopleMatch';
import type { FullPlan, PersonSnap } from './peopleSnap';
import { headerOf, intText, type RawSheet } from './roster';
import { famCols, isPersonRow } from './rosterColumns';
import { withRows } from './rowInsert';
import { tableRows } from './tableRows';
import type { WVal } from './writeCells';

type Who = 'p' | 'c';

/** The own columns of the table of a binding. A heading the app reads as its own column keeps that meaning. */
function colsOf(s: Pick<AppState, 'ownFields'>, who: Who, sheet: RawSheet, b: SourceBinding): OwnCol[] {
  const head = sheet.rows[b.header] || [];
  if (!s.ownFields?.length || b.own) return [];
  const fam = who === 'p' ? famCols(Array.from(head, (v) => norm(cellText(v ?? null)))) : {};
  return ownHeads(s, who, head, new Set(Object.values({ ...fam, ...b.cols }) as number[]));
}

const nameKey = (last: string, first: string, father: string): string =>
  [last, first, father].map((x) => greekLook(upperKey(x).trim())).join('|');

/**
 * Puts on each roster row what the own columns of the main sheet say for him (first row wins, as for the other
 * columns), and returns the line of the preview. `binding` null: the headings are found as `parseRoster` found them.
 */
export function rosterOwn(
  s: Pick<AppState, 'ownFields'>,
  sheet: RawSheet | undefined,
  binding: SourceBinding | null,
  rows: ImportRow[],
  desk: string | null,
): { rows: ImportRow[]; note: string } {
  const none = { rows, note: '' };
  if (!sheet || !s.ownFields?.length) return none;
  const auto = binding ? null : headerOf(sheet);
  const b = binding || (auto && ({ file: '', sheet: sheet.name, header: auto.row, cols: auto.cols } as SourceBinding));
  if (!b) return none;
  const { mine, others } = splitDesk(colsOf(s, 'p', sheet, b), desk);
  if (!mine.length && !others.length) return none;
  const keys = (asm: string, last: string, first: string, father: string) =>
    asm ? '#' + asm : nameKey(last, first, father);
  const index = new Map(rows.map((r) => [keys(r.asm, r.last, r.first, r.father), r]));
  const got = new Map<ImportRow, Record<string, string>>();
  const reader = ownReader(mine);
  const txt = (row: CellValue[], c: number | undefined) => (c == null ? '' : cellText(row[c] ?? null));
  for (let r = b.header + 1; r < sheet.rows.length; r++) {
    const row = sheet.rows[r];
    if (!row) continue;
    const [last, first, father] = [txt(row, b.cols.last), txt(row, b.cols.first), txt(row, b.cols.father)];
    if (!last || !first || !isPersonRow(last, first, father)) continue;
    const hit = index.get(keys(intText(txt(row, b.cols.asm)), last, first, father));
    if (hit && !got.has(hit)) got.set(hit, reader.read(row, r));
  }
  return {
    rows: rows.map((r) => (got.has(r) && mine.length ? { ...r, own: got.get(r) } : r)),
    note: ownNote(
      mine.map((x) => x.f.name),
      reader.bad,
      others,
    ),
  };
}

/**
 * True when some row of the top of a sheet carries the name of a visible field, so a change of a value may have to be
 * written there. A cheap test on the kept copy of the file; the plan of the write decides what really changes.
 */
export const mayHaveOwnColumn = (s: Pick<AppState, 'ownFields'>, who: Who, sheet: RawSheet): boolean =>
  sheet.rows.slice(0, 40).some((row) => !!row && ownHeads(s, who, row, new Set()).length > 0);

/** The matched rows of a table: the person or cadre member of each (`p:<id>` / `c:<id>`); first row wins. */
function ownRows(s: AppState, who: Who, sheet: RawSheet, b: SourceBinding): { r: number; id: string }[] {
  const people = who === 'p' ? makeMatcher(s.people) : null;
  const cadre = who === 'c' ? cadreMatcher(identsOf(s.cadreList || [])) : null;
  const seen = new Set<string>();
  return tableRows(sheet, b.header, b.cols).records.flatMap(({ r, v }) => {
    let id: string | null = null;
    if (people) {
      const m = people(v);
      id = m.pid == null || m.alts ? null : String(m.pid);
    } else if (cadre) id = cadre(v).id;
    if (id == null || seen.has(id)) return [];
    seen.add(id);
    return [{ r, id }];
  });
}

/**
 * What the file holds for one man after a read, in the words the app writes. A cell the app cannot read, or a value the
 * app did not take over an empty card, is remembered as the card's value, so no later write removes it.
 */
function heldCell(col: OwnCol, key: string, cell: CellValue, before: string | undefined): string {
  const now = ownPaper(col.f, key);
  const file = cellPaper(col.f, cell);
  if (file === null) return now;
  return !now && file && file !== before ? '' : file;
}

/**
 * The own values of the file by person id (`of:<field>` → words), for the memory of a sync (`prev` = the memory
 * before). Empty when the table has no own column.
 */
export function heldOwn(
  s: AppState,
  who: Who,
  sheet: RawSheet,
  b: SourceBinding,
  prev: (id: string) => Record<string, string> | null | undefined,
): Record<string, Record<string, string>> {
  const cols = colsOf(s, who, sheet, b);
  if (!cols.length) return {};
  return Object.fromEntries(
    ownRows(s, who, sheet, b).map(({ r, id }) => [
      id,
      Object.fromEntries(
        cols.map((col) => [
          ownKey(col.f.id),
          heldCell(col, who + ':' + id, sheet.rows[r]?.[col.c] ?? null, prev(id)?.[ownKey(col.f.id)]),
        ]),
      ),
    ]),
  );
}

/** The memory of the roster after a read: the snapshot of `snapFromSheet` with the own columns of the file. */
export function withOwnSnap(
  snap: Record<number, PersonSnap>,
  s: AppState,
  sheet: RawSheet,
  b: SourceBinding,
  before: Record<number, PersonSnap> | undefined,
): Record<number, PersonSnap> {
  const held = heldOwn(s, 'p', sheet, b, (id) => before?.[+id]);
  const merged = Object.entries(snap).map(([id, v]) => [id, { ...v, ...held[id] }]);
  return Object.fromEntries(merged);
}

/** True when the column already holds a text that the field reads: then the app writes text too, so the column stays one kind. */
const asText = (sheet: RawSheet, header: number, { f, c }: OwnCol): boolean =>
  sheet.rows.slice(header + 1).some((row) => {
    const v = row?.[c];
    return typeof v === 'string' && !!v.trim() && cellPaper(f, v) !== null;
  });

/** The cell of a value: a number and a date stay a number and a date of Excel (a sum or a sort of the user works). */
function typed(f: OwnField, key: string, paper: string, text: boolean): WVal {
  const t = typeOf(f);
  if (!text && t === 'date') return { date: ownValue(f, key) };
  return (!text && t === 'num' ? ownNum(f, key) : null) ?? paper;
}

/** One cell of an own column in a write: what goes in (undefined = nothing) and what the memory keeps. */
function ownCell(
  col: OwnCol & { text: boolean },
  key: string,
  cell: CellValue,
  was: string | undefined,
  fresh: boolean,
) {
  const now = ownPaper(col.f, key);
  const filled = cellText(cell) !== '';
  if (ownValue(col.f, key) ? sameAsPaper(col.f, key, cell) : !filled) return { held: now };
  // a new row, or a column never synced: only an empty cell is filled. Else only what changed in the app.
  const write = fresh || (was === undefined ? !filled && now !== '' : now !== was);
  if (!write) return { held: was ?? now };
  return { v: now ? typed(col.f, key, now, col.text) : null, held: now };
}

/** The sheet as it will be after the plan (before its deletes). */
function afterPlan(before: RawSheet, plan: FullPlan): RawSheet {
  const rows = before.rows.slice();
  const own = new Set<number>();
  for (const { r, c, v } of plan.sets) {
    if (!own.has(r)) rows[r] = (rows[r] || []).slice();
    own.add(r);
    rows[r][c] = v !== null && typeof v === 'object' ? v.date : v;
  }
  return { ...before, rows };
}

/** The own cells of a plan, and the words the memory keeps for each matched row. */
function ownPlan(
  s: AppState,
  who: Who,
  sheet: RawSheet,
  b: SourceBinding,
  plan: FullPlan,
  cols: OwnCol[],
  was: (id: string) => Record<string, string> | null | undefined,
) {
  const steps = plan.inserts || (plan.insert ? [plan.insert] : []);
  const before = withRows(sheet, steps);
  const after = afterPlan(before, plan);
  const had = new Set(tableRows(before, b.header, b.cols).records.map((x) => x.r));
  const dead = new Set(plan.deletes || []);
  const sets: FullPlan['sets'] = [];
  const held = new Map<string, Record<string, string>>();
  const shaped = cols.map((col) => ({ ...col, text: asText(sheet, b.header, col) }));
  for (const { r, id } of ownRows(s, who, after, b)) {
    if (dead.has(r)) continue;
    const kept = shaped.map((col) => {
      const k = ownKey(col.f.id);
      const x = ownCell(col, who + ':' + id, before.rows[r]?.[col.c] ?? null, was(id)?.[k], !had.has(r));
      if (x.v !== undefined && !sheet.fx?.has(r + ':' + col.c)) sets.push({ r, c: col.c, v: x.v });
      return [k, x.held] as const;
    });
    held.set(id, Object.fromEntries(kept));
  }
  // a row the plan empties (a man who left, at the end of the table) loses its own cells too
  const still = new Set(tableRows(after, b.header, b.cols).records.map((x) => x.r));
  const emptied = new Set(plan.sets.filter((x) => x.v === null && had.has(x.r) && !still.has(x.r)).map((x) => x.r));
  for (const r of emptied)
    for (const col of cols) if (cellText(before.rows[r]?.[col.c] ?? null)) sets.push({ r, c: col.c, v: null });
  return { sets, held };
}

/** The own keys of an old memory of one man. */
const ownOnly = (o: Record<string, string> | null | undefined): Record<string, string> =>
  Object.fromEntries(Object.entries(o || {}).filter(([k]) => k.startsWith('of:')));

/** Rows that change only in an own column count as changed people. */
function moreChanged(plan: FullPlan, sets: FullPlan['sets']): number {
  const known = new Set(plan.sets.map((x) => x.r));
  return new Set(sets.filter((x) => !known.has(x.r)).map((x) => x.r)).size;
}

/**
 * Adds to the plan of the roster (`who` 'p') or of the cadre sheet ('c') the cells of the own columns the FILE already
 * has, and keeps in the memory what they hold. With no such column the plan is returned as it is.
 */
export function ownWrites(
  s: AppState,
  who: Who,
  sheet: RawSheet,
  b: SourceBinding,
  meta: { snap?: Record<number, PersonSnap>; base?: Record<string, string> } | undefined,
  plan: FullPlan,
): FullPlan {
  const cols = colsOf(s, who, sheet, b);
  if (!cols.length) return plan;
  const old = (id: string) => (who === 'p' ? meta?.snap?.[+id] : parse(meta?.base?.[id]));
  const { sets, held } = ownPlan(s, who, sheet, b, plan, cols, old);
  const out = { ...plan, sets: [...plan.sets, ...sets], changed: plan.changed + moreChanged(plan, sets) };
  const keep = (id: string, v: Record<string, string>) => ({ ...v, ...ownOnly(old(id)), ...held.get(id) });
  // a plan with no memory keeps none
  if (who === 'p') {
    if (!plan.snap) return out;
    // only men the memory already knows: a new entry with own keys alone would look like «everything changed»
    return { ...out, snap: Object.fromEntries(Object.entries(plan.snap).map(([id, v]) => [id, keep(id, v)])) };
  }
  if (!plan.base) return out;
  const base = Object.entries(plan.base).map(([id, v]) => [id, JSON.stringify(keep(id, parse(v) || {}))]);
  return { ...out, base: Object.fromEntries(base) };
}

/** The read of the cadre sheet with the own columns: `own` on the adds and the updates, and the line of the preview. */
export type CadresOwnRead = Omit<CadresRead, 'adds' | 'updates'> & {
  adds: (CadresRead['adds'][number] & { own?: Record<string, string> })[];
  updates: (CadresRead['updates'][number] & { own?: Record<string, string> })[];
  ownNote?: string;
};

/** What the Excel changed in the own cells of one known cadre member (same rules as his other columns). */
function cadreChange(mine: OwnCol[], key: string, read: Record<string, string>, bv: Record<string, string> | null) {
  const own: Record<string, string> = {};
  const what: string[] = [];
  for (const { f } of mine) {
    const v = read[f.id];
    if (v === undefined) continue;
    const held = bv?.[ownKey(f.id)];
    const file = cellPaper(f, v) ?? v;
    const now = ownPaper(f, key);
    // the Excel has what it had (only the app changed), says the same, or is empty where it never held a value
    if (upperKey(file) === upperKey(now) || (held !== undefined && upperKey(held) === upperKey(file))) continue;
    if (!v && !held) continue;
    own[f.id] = v;
    what.push(f.name + ': ' + (now || '(κενό)') + ' → ' + (file || '(κενό)'));
  }
  return { own, what };
}

/** Adds the own columns of the cadre sheet to its read (`planCadres`). Fields of another desk are left out. */
export function cadreOwn(
  read: CadresRead,
  sheet: RawSheet,
  b: SourceBinding,
  s: AppState,
  meta: Meta | undefined,
  desk: string | null,
): CadresOwnRead {
  const { mine, others } = splitDesk(colsOf(s, 'c', sheet, b), desk);
  if (!mine.length && !others.length) return read;
  const reader = ownReader(mine);
  const out: CadresOwnRead = { ...read, adds: read.adds.slice(), updates: read.updates.slice() };
  out.adds = out.adds.map((a) => ({ ...a, own: reader.read(sheet.rows[a.r] || [], a.r) }));
  const byId = new Map((s.cadreList || []).map((c) => [c.id, c]));
  for (const { r, id } of ownRows(s, 'c', sheet, b)) {
    const { own, what } = cadreChange(mine, 'c:' + id, reader.read(sheet.rows[r] || [], r), parse(meta?.base?.[id]));
    if (!what.length) continue;
    const i = out.updates.findIndex((u) => u.id === id);
    const c = byId.get(id);
    if (i >= 0) out.updates[i] = { ...out.updates[i], own, what: [...out.updates[i].what, ...what] };
    else if (c) {
      out.updates.push({ id, r, who: nameOf(c), patch: {}, what, own, conflict: false });
      out.same = Math.max(0, out.same - 1);
    }
  }
  out.ownNote = ownNote(
    mine.map((x) => x.f.name),
    reader.bad,
    others,
  );
  return out;
}

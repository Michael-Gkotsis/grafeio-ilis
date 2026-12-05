// Template map («Χάρτης προτύπου»): for a form of another unit the app keeps WHAT goes into EVERY cell.
//
// Purpose: the checked map (`CellMap`), its reading from the settings (`cellMapsOf`, `cellMapFor`), the value of every
//   map cell for a day (`mapValues`), the seats that have a person but no cell (`seatsWithoutCell`) and the row changes
//   and columns of the form a map may hold (`RowOp`, `GrowOp`, `asRowOps`).
// Does NOT: read or write a file (main/shared/forms/cellFill.ts does), find tables or read the words of a form, or make a
//   map (the screens of the next steps do).
// Owner layer: core/excel-in (pure).
// Why: the old paths read the words of the form again on every export and guessed where each value goes; a wrong guess
//   damaged the unit's form. The map is made once; the export writes only its cells, so the layout of the form (across,
//   down, two tables, the unit's own words) does not matter. A count cell uses the rules of hkRules.ts (the same numbers
//   as `hkaiCounts`); a seat cell holds the person of one service seat of the day (`guards[date][k]`); a text cell holds a
//   text of the form that changes with the day (the title with the date); a list cell holds the i-th person of a state
//   (hospital, attached elsewhere...), for the lists of people below the services. Row changes (a new duty, a new state
//   list, a duty of the form the unit does not have) are done on the output copy before the cells are written, so the
//   cells of the map are the places AFTER the changes and the unit's file never changes. An ΗΚΑΙ map also keeps the
//   headings the user answered on the screen (`heads`, cellMapHk.ts); they are for the screen only.
// Covering test: test/cell-map.test.ts, test/cell-map-hk.test.ts (headings, totals with own columns).
import type { AppState } from '../model/state';
import type { Phase } from '../model/duty';
import { DOW_FULL, dmy, parseD, type ISODate } from '../lib/dates';
import { fullName, type Person } from '../model/person';
import { hkOn } from '../model/settingsAccess';
import { rankTxt } from '../people/ranks';
import { hkColsOf } from '../people/hkRows';
import { hkaiClassify } from '../duty/hkaiCount';
import { seatMap } from '../duty/indexes';
import { buildLexicon } from './lexicon';
import { STATE_TARGETS, stateWho } from './listSvc';
import { asColRule, asRowRule, HkEngine, liveCol, type ColRule, type RowRule } from './hkRules';

/** The parts of a person a seat cell can hold. `who` = rank + full name, `name` = full name. */
export const SEAT_PARTS = ['who', 'name', 'last', 'first', 'rank'] as const;
/** One of `SEAT_PARTS`. */
export type SeatPart = (typeof SEAT_PARTS)[number];

/**
 * One cell of a map. `ref` is an A1 reference («E10»); `sheet` only when the cell is on another sheet than the map's.
 * A count cell is empty when the count is 0, unless `zero` asks for a written 0. A text cell may hold the words of
 * `MAP_WORDS`; a text cell with no text empties the cell (a fixed text of the form that is not right). A list cell is person number `i` (from 0) of the state `state` (a value of `STATE_TARGETS`, «st:NOS»).
 */
export type MapSlot = { ref: string; sheet?: string } & (
  | { t: 'count'; row: RowRule; col: ColRule; zero?: boolean }
  | { t: 'seat'; k: string; part: SeatPart }
  | { t: 'text'; text: string }
  | { t: 'list'; state: string; i: number; part: SeatPart }
);

/**
 * One row change of the form, in the order the user made it; rows count from 1, as they are after the changes before it.
 * `del` = the rows `r`…`r+n-1` go. `copy` = a copy of the rows `r`…`r+n-1` (look, merges, texts) goes below row `to`
 * (`to` 0 = above the first row; never between the copied rows).
 * @decision Michael 4/12 18:32: a form must take new duties and state lists, and lose a duty it had fixed.
 */
export type RowOp = { t: 'del'; r: number; n: number } | { t: 'copy'; r: number; n: number; to: number } | GrowOp;
/**
 * «Πρόσθεσε στο έντυπο» of the ΗΚΑΙ (step 4b): `row` = `n` new rows directly below the rows `r`…`r+n-1`, `col` = `n` new
 * columns directly right of the columns `c`…`c+n-1`. The new lines are like the old ones: look, merges and their
 * formulas written for the new place; texts and numbers are NOT copied. The formulas of the sheet that count the old
 * line count the new one too (main/shared/forms/cellGrow.ts). `put` = the texts the user gave the new line (its title):
 * a cell AFTER the change → the text, stored as typed.
 * @decision Michael 4/12: a form must be extendable; the change is in the map, the unit's file never changes.
 */
export type GrowOp =
  | { t: 'row'; r: number; n: number; put?: [string, string][] }
  | { t: 'col'; c: number; n: number; put?: [string, string][] };
/** The most row changes a map may hold. */
export const MAX_OPS = 60;
/** The most rows one row change may delete or copy. */
export const MAX_OP_ROWS = 200;
/** The most new rows or columns of one `row` / `col` change. */
export const MAX_GROW = 8;
/** The most texts one `row` / `col` change may hold. */
export const MAX_PUT = 12;
/** The longest text of a `row` / `col` change, in characters. */
export const MAX_PUT_TEXT = 120;

/**
 * A heading of an ΗΚΑΙ form the user answered on the screen «Χάρτης…» (step 3, cellMapHk.ts): `who` = the rows it
 * counts, `col` = the state it counts, `skip` = it is not counted. The screen makes the count cells from them; the
 * export writes only `slots` and never reads the headings.
 */
export type MapHead = { ref: string } & ({ t: 'who'; row: RowRule } | { t: 'col'; col: ColRule } | { t: 'skip' });

/**
 * A checked template map. `hash` = sha1 of the file it was made for: another file, or the same file after a change,
 * is not filled with it. `done` = the user answered for every cell; a map that is not done writes nothing.
 * `skip` = the seats the user said are not on this form: the export does not warn about them (an ΗΚΑΙ map keeps the
 * rows and states with that answer here, keys `row:…` / `col:…`).
 * `ops` = the row changes of the form; the cells of `slots` are the places after them. `heads` = see `MapHead`.
 */
export interface CellMap {
  id: string;
  kind: 'hkai' | 'services';
  phase?: Phase;
  name: string;
  sheet: string;
  hash: string;
  done: boolean;
  slots: MapSlot[];
  skip?: string[];
  ops?: RowOp[];
  heads?: MapHead[];
}

/** The value of one map cell. `null` empties the cell. */
export interface SlotValue {
  sheet: string;
  ref: string;
  value: string | number | null;
}

const CELL_REF = /^[A-Z]{1,3}[1-9]\d{0,6}$/;
const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);

function asSlot(x: unknown): MapSlot | null {
  if (!isObj(x) || typeof x.ref !== 'string' || !CELL_REF.test(x.ref)) return null;
  const at = { ref: x.ref, ...(typeof x.sheet === 'string' && x.sheet ? { sheet: x.sheet } : {}) };
  if (x.t === 'count') {
    const row = asRowRule(x.row);
    const col = asColRule(x.col);
    return row && col ? { ...at, t: 'count', row, col, ...(x.zero === true ? { zero: true } : {}) } : null;
  }
  if (x.t === 'seat' && typeof x.k === 'string' && x.k && SEAT_PARTS.includes(x.part as SeatPart))
    return { ...at, t: 'seat', k: x.k, part: x.part as SeatPart };
  if (x.t === 'text' && typeof x.text === 'string') return { ...at, t: 'text', text: x.text.trim() ? x.text : '' };
  if (x.t === 'list') return asListSlot(at, x);
  return null;
}

function asListSlot(at: { ref: string; sheet?: string }, x: Record<string, unknown>): MapSlot | null {
  const knownState = typeof x.state === 'string' && STATE_TARGETS.some((target) => target.value === x.state);
  const index = Number.isInteger(x.i) && (x.i as number) >= 0;
  if (!knownState || !index || !SEAT_PARTS.includes(x.part as SeatPart)) return null;
  return { ...at, t: 'list', state: x.state as string, i: x.i as number, part: x.part as SeatPart };
}

function asHead(x: unknown): MapHead | null {
  if (!isObj(x) || typeof x.ref !== 'string' || !CELL_REF.test(x.ref)) return null;
  if (x.t === 'skip') return { ref: x.ref, t: 'skip' };
  const row = x.t === 'who' ? asRowRule(x.row) : null;
  if (row) return { ref: x.ref, t: 'who', row };
  const col = x.t === 'col' ? asColRule(x.col) : null;
  return col ? { ref: x.ref, t: 'col', col } : null;
}

/**
 * The headings as they are read: one that cannot be read, or a second one for the same cell, is left out. The map stays
 * in use, because a heading writes nothing.
 */
export function asHeads(x: unknown): MapHead[] {
  const heads = (Array.isArray(x) ? (x as unknown[]) : []).map(asHead).filter((head): head is MapHead => !!head);
  return heads.filter((head, i) => heads.findIndex((other) => other.ref === head.ref) === i);
}

const rowNum = (x: unknown, min: number, max: number): x is number =>
  Number.isInteger(x) && (x as number) >= min && (x as number) <= max;

const colNum = (ref: string): number =>
  (/^[A-Z]+/.exec(ref) || [''])[0].split('').reduce((sum, ch) => sum * 26 + ch.charCodeAt(0) - 64, 0);

/** One text of a new line: only in a cell of the new line itself (lines `at + n`…`at + 2n - 1`). */
function asPut(x: unknown, row: boolean, at: number, n: number): [string, string] | null {
  if (!Array.isArray(x) || typeof x[0] !== 'string' || !CELL_REF.test(x[0]) || typeof x[1] !== 'string') return null;
  const text = x[1].trim();
  if (!text || x[1].length > MAX_PUT_TEXT) return null;
  const line = row ? Number((/\d+$/.exec(x[0]) || ['0'])[0]) : colNum(x[0]);
  return line > at + n - 1 && line <= at + 2 * n - 1 ? [x[0], text] : null;
}

/** A new row or column; null when it cannot be read, a text is outside the new line or a cell has two texts. */
function asGrow(x: Record<string, unknown>): GrowOp | null {
  const row = x.t === 'row';
  const at = row ? x.r : x.c;
  if (!rowNum(at, 1, row ? 1048576 : 16384 - MAX_GROW) || !rowNum(x.n, 1, MAX_GROW)) return null;
  if (x.put != null && (!Array.isArray(x.put) || x.put.length > MAX_PUT)) return null;
  const n = x.n;
  const put = ((x.put as unknown[] | undefined) || []).map((one) => asPut(one, row, at, n));
  const twice = put.some((one, i) => put.findIndex((other) => other?.[0] === one?.[0]) !== i);
  if (put.some((one) => !one) || twice) return null;
  const texts = put.length ? { put: put as [string, string][] } : {};
  return row ? { t: 'row', r: at, n, ...texts } : { t: 'col', c: at, n, ...texts };
}

function asRowOp(x: unknown): RowOp | null {
  if (isObj(x) && (x.t === 'row' || x.t === 'col')) return asGrow(x);
  if (!isObj(x) || !rowNum(x.r, 1, 1048576) || !rowNum(x.n, 1, MAX_OP_ROWS)) return null;
  if (x.t === 'del') return { t: 'del', r: x.r, n: x.n };
  const outside = rowNum(x.to, 0, 1048576) && (x.to < x.r || x.to >= x.r + x.n - 1);
  return x.t === 'copy' && outside ? { t: 'copy', r: x.r, n: x.n, to: x.to as number } : null;
}

/**
 * The row changes as they will run. Nothing saved gives an empty list.
 * @returns null when one change cannot be read: the map is then not used, because its cells would land on wrong rows
 */
export function asRowOps(x: unknown): RowOp[] | null {
  if (x == null) return [];
  if (!Array.isArray(x) || x.length > MAX_OPS) return null;
  const ops = x.map(asRowOp);
  return ops.some((op) => !op) ? null : (ops as RowOp[]);
}

/** The words a text cell may hold: `{date}` = 16/11/2026, `{dateLong}` = 16 ΝΟΕΜΒΡΙΟΥ 2026, `{weekday}` = Δευτέρα. */
export const MAP_WORDS = ['{date}', '{dateLong}', '{weekday}'] as const;
const MONTH_GEN = [
  'ΙΑΝΟΥΑΡΙΟΥ',
  'ΦΕΒΡΟΥΑΡΙΟΥ',
  'ΜΑΡΤΙΟΥ',
  'ΑΠΡΙΛΙΟΥ',
  'ΜΑΪΟΥ',
  'ΙΟΥΝΙΟΥ',
  'ΙΟΥΛΙΟΥ',
  'ΑΥΓΟΥΣΤΟΥ',
  'ΣΕΠΤΕΜΒΡΙΟΥ',
  'ΟΚΤΩΒΡΙΟΥ',
  'ΝΟΕΜΒΡΙΟΥ',
  'ΔΕΚΕΜΒΡΙΟΥ',
];

/** The text of a text cell for day `date`: every word of `MAP_WORDS` becomes the day. The writer makes capitals. */
export function mapText(text: string, date: ISODate): string {
  const day = parseD(date);
  return text
    .replace(/\{dateLong\}/g, day.getDate() + ' ' + MONTH_GEN[day.getMonth()] + ' ' + day.getFullYear())
    .replace(/\{date\}/g, dmy(date))
    .replace(/\{weekday\}/g, DOW_FULL[day.getDay()]);
}

const partOf = (person: Person, part: SeatPart): string =>
  ({
    who: (rankTxt(person) + ' ' + fullName(person)).trim(),
    name: fullName(person),
    last: person.last,
    first: person.first,
    rank: rankTxt(person),
  })[part];

function asMap(m: unknown): CellMap | null {
  if (!isObj(m) || typeof m.id !== 'string' || (m.kind !== 'hkai' && m.kind !== 'services')) return null;
  if (typeof m.sheet !== 'string' || typeof m.hash !== 'string' || !m.hash || !Array.isArray(m.slots)) return null;
  const slots = m.slots.map(asSlot);
  // one broken cell (or a cell kind of a newer version) makes the whole map unusable: half a map would leave cells stale
  if (slots.some((slot) => !slot)) return null;
  const ops = asRowOps(m.ops);
  if (!ops) return null;
  const heads = asHeads(m.heads);
  return {
    id: m.id,
    kind: m.kind,
    ...(typeof m.phase === 'string' ? { phase: m.phase } : {}),
    name: typeof m.name === 'string' ? m.name : '',
    sheet: m.sheet,
    hash: m.hash,
    done: m.done === true,
    slots: slots as MapSlot[],
    ...(Array.isArray(m.skip) && m.skip.length
      ? { skip: m.skip.filter((k): k is string => typeof k === 'string') }
      : {}),
    ...(ops.length ? { ops } : {}),
    ...(heads.length ? { heads } : {}),
  };
}

/**
 * The maps of the settings that can be read whole. A map with a broken cell, or from a newer version, is left out; it
 * stays in the settings untouched.
 */
export function cellMapsOf(settings: { cellMaps?: unknown } | undefined): CellMap[] {
  const stored = Array.isArray(settings?.cellMaps) ? (settings.cellMaps as unknown[]) : [];
  return stored.map(asMap).filter((m): m is CellMap => !!m);
}

/**
 * The map of this file (`hash`) for the form, or null. A services form has one map per phase (other seats).
 * @param hash sha1 of the template file, hex
 */
export function cellMapFor(
  settings: { cellMaps?: unknown } | undefined,
  kind: CellMap['kind'],
  hash: string,
  phase?: Phase,
): CellMap | null {
  return (
    cellMapsOf(settings).find(
      (m) => m.kind === kind && m.hash === hash && (kind !== 'services' || m.phase === phase),
    ) || null
  );
}

/**
 * Which person of a state list a list cell takes: the place of its number `i` among the numbers the state has in the
 * map, with no holes. When a cell of a list leaves the map or its row is deleted (i: 0, 2), the next cell takes the
 * 2nd person, not the 3rd, so no person is lost in the middle.
 * @returns the person index (from 0) for a list slot of `slots`
 */
export function listRank(slots: MapSlot[]): (slot: { state: string; i: number }) => number {
  const numbers = slots.reduce((byState, slot) => {
    if (slot.t === 'list') byState.set(slot.state, (byState.get(slot.state) || new Set<number>()).add(slot.i));
    return byState;
  }, new Map<string, Set<number>>());
  const order = new Map([...numbers].map(([state, set]) => [state, [...set].sort((a, b) => a - b)] as const));
  return (slot) => Math.max(0, (order.get(slot.state) || []).indexOf(slot.i));
}

/**
 * The value of every cell of the map for day `date`, in the order of the slots.
 * A seat with no person gives null (the cell is emptied). Text is given as the app holds it; the writer makes capitals.
 */
export function mapValues(s: AppState, date: ISODate, map: CellMap): SlotValue[] {
  let engine: HkEngine | null = null;
  // the classification of the whole unit is made once, and only when the map has a count cell
  const counts = (): HkEngine => {
    engine ||= new HkEngine(
      hkaiClassify(s, date),
      buildLexicon({ lists: s.settings.lists }),
      hkOn(s.settings, 'prov') ? s.settings.hkai?.prov || {} : {},
    );
    return engine;
  };
  const personById = seatMap(s);
  const seats = s.guards[date] || {};
  // the people of a state are found once per state, in the order of `stateWho` (by last name)
  const lists = new Map<string, Person[]>();
  const inState = (state: string): Person[] => {
    if (!lists.has(state)) lists.set(state, stateWho(s, date, state));
    return lists.get(state)!;
  };
  const rank = listRank(map.slots);
  const ownCols = hkColsOf(s.settings.lists);
  return map.slots.map((slot) => {
    const at = { sheet: slot.sheet || map.sheet, ref: slot.ref };
    if (slot.t === 'count') {
      // a total of a whole group also counts the own columns the unit added after the map was saved
      const n = counts().count(slot.row, liveCol(slot.col, ownCols));
      return { ...at, value: n || (slot.zero ? 0 : null) };
    }
    if (slot.t === 'text') return { ...at, value: mapText(slot.text, date) };
    const person =
      slot.t === 'list'
        ? inState(slot.state)[rank(slot)]
        : seats[slot.k] != null
          ? personById.get(seats[slot.k] as number)
          : undefined;
    return { ...at, value: person ? partOf(person, slot.part) : null };
  });
}

/**
 * The states that have more people on day `date` than name cells in the map. The export reports them: a person the
 * form has no row for is not hidden. A cell for the rank alone does not count.
 */
export function listsOver(
  s: AppState,
  date: ISODate,
  map: CellMap,
): { state: string; label: string; people: number; cells: number }[] {
  const rows = new Map<string, Set<number>>();
  for (const slot of map.slots)
    if (slot.t === 'list' && slot.part !== 'rank')
      rows.set(slot.state, (rows.get(slot.state) || new Set<number>()).add(slot.i));
  return [...rows]
    .map(([state, indexes]) => ({
      state,
      label: STATE_TARGETS.find((target) => target.value === state)?.label || state,
      people: stateWho(s, date, state).length,
      cells: indexes.size,
    }))
    .filter((list) => list.people > list.cells);
}

/**
 * The seats (of `keys`, the seats of the phase) that have a person on day `date` but no cell for the name in the map.
 * The export reports them; it does not hide a person the form has no place for. A cell for the rank alone does not count.
 */
export function seatsWithoutCell(s: AppState, date: ISODate, map: CellMap, keys: string[]): string[] {
  const named = new Set([
    ...(map.skip || []),
    ...map.slots.flatMap((slot) => (slot.t === 'seat' && slot.part !== 'rank' ? [slot.k] : [])),
  ]);
  const personById = seatMap(s);
  const seats = s.guards[date] || {};
  return keys.filter((k) => seats[k] != null && personById.has(seats[k] as number) && !named.has(k));
}

// Reading a template map from the settings.
//
// Purpose: the maps of the settings that can be read whole (`cellMapsOf`), the map of a file (`cellMapFor`) and the
//   checks of their parts (`asHeads`, `asRowOps`, `asGrowLists`).
// Does NOT: give the value of a cell (cellMap.ts), read or write a file, or change the stored settings: a map that
//   cannot be read stays in the settings untouched.
// Owner layer: core/excel-in (pure).
// Why: users upgrade in place and may go back to an older version. A map with one broken cell, or with a cell kind, a
//   list source, a column or a row change of a newer version, is not used at all: half a map would leave cells stale
//   or land on wrong rows. Things that write nothing (headings, the lists that grow) are only left out.
//   cellMap.ts re-exports this file, so importers keep their path.
// Covering test: test/cell-map.test.ts, test/cell-map-lists.test.ts, test/cell-map-back.test.ts.
import { seatAlias } from '../duty/posts';
import type { Phase } from '../model/duty';
import type { Settings } from '../model/settings';
import { isBackItem } from './cellMapBackItems';
import { MAX_FMT, asComboFields, comboPartOf } from './cellMapCombo';
import { readSource } from './cellMapMulti';
import { isListKey } from './cellMapLists';
import {
  MAX_GROW,
  MAX_OP_ROWS,
  MAX_OPS,
  MAX_PUT,
  MAX_PUT_TEXT,
  isListPart,
  isSeatPart,
  type CellMap,
  type GrowOp,
  type HoursFields,
  type ListPart,
  type MapHead,
  type MapSeen,
  type MapSlot,
  type RowOp,
  type SeatPart,
} from './cellMapTypes';
import { asColRule, asRowRule } from './hkRules';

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
  if (x.t === 'seat' && typeof x.k === 'string' && x.k) {
    const combo = asComboFields(x);
    if (combo === null) return null;
    if (combo) return { ...at, t: 'seat', k: x.k, part: comboPartOf(combo.parts!, true) as SeatPart, ...combo };
    return isSeatPart(x.part) ? { ...at, t: 'seat', k: x.k, part: x.part } : null;
  }
  if (x.t === 'text' && typeof x.text === 'string')
    return { ...at, t: 'text', text: x.text.trim() ? x.text : '', ...asHoursFields(x) };
  if (x.t === 'list' || x.t === 'back') return asRowSlot(at, x);
  return null;
}

/** A cell with a number `i`: a person of a name list or a row of the back page. */
function asRowSlot(at: { ref: string; sheet?: string }, x: Record<string, unknown>): MapSlot | null {
  if (!Number.isInteger(x.i) || (x.i as number) < 0) return null;
  const i = x.i as number;
  if (x.t === 'back') return isBackItem(x.item) ? { ...at, t: 'back', item: x.item, i } : null;
  const source = readSource(x);
  if (!source) return null;
  const { state, fields } = source;
  const combo = asComboFields(x);
  if (combo === null) return null;
  if (combo) return { ...at, t: 'list', state, i, part: comboPartOf(combo.parts!, false) as ListPart, ...combo, ...fields };
  return isListPart(x.part) ? { ...at, t: 'list', state, i, part: x.part, ...fields } : null;
}

/** The optional fields of a text cell with seat words (PC.2); what cannot be read is left out (the text stays). */
function asHoursFields(x: Record<string, unknown>): HoursFields {
  const hf = typeof x.hf === 'string' && x.hf && x.hf.length <= MAX_FMT ? x.hf : '';
  return {
    ...(typeof x.k === 'string' && x.k ? { k: x.k } : {}),
    ...(hf ? { hf } : {}),
    ...(hf && typeof x.hs === 'string' && x.hs.length <= 20 ? { hs: x.hs } : {}),
    ...(x.hn === true ? { hn: true as const } : {}),
  };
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
  if (x.t === 'hide')
    return typeof x.svc === 'string' && x.svc && x.svc.length <= 80 ? { t: 'hide', r: x.r, n: x.n, svc: x.svc } : null;
  const outside = rowNum(x.to, 0, 1048576) && (x.to < x.r || x.to >= x.r + x.n - 1);
  if (x.t !== 'copy' || !outside) return null;
  const times = x.times == null ? 1 : x.times;
  if (!rowNum(times, 1, MAX_GROW) || x.n * times > MAX_OP_ROWS) return null;
  if (x.svc != null && (typeof x.svc !== 'string' || !x.svc || x.svc.length > 80)) return null;
  return {
    t: 'copy',
    r: x.r,
    n: x.n,
    to: x.to as number,
    ...(x.times == null ? {} : { times: times as number }),
    ...(x.svc == null ? {} : { svc: x.svc as string }),
  };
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

/**
 * The lists that take new rows: only the ones that can be read. A list that cannot be read only does not grow (the
 * export says how many people did not fit), so the map stays in use.
 */
export const asGrowLists = (x: unknown): string[] => [
  ...new Set((Array.isArray(x) ? (x as unknown[]) : []).filter(isListKey)),
];

/** The keys of `CellMap.skipSeen`: strings that are also in `skip` (a seat that left `skip` leaves here). No key is not a broken map. */
function asSkipSeen(seen: unknown, skip: unknown): string[] {
  if (!Array.isArray(seen) || !Array.isArray(skip)) return [];
  return seen.filter((k): k is string => typeof k === 'string' && skip.includes(k));
}

/** The keys of `CellMap.keep`: «E10» or «Sheet!E10». Anything else is dropped; no key is not a broken map. */
export function asKeep(x: unknown): string[] {
  const ok = (k: unknown): k is string => typeof k === 'string' && /^(?:[^!]{1,64}!)?[A-Z]{1,3}[1-9]\d{0,6}$/.test(k);
  return [...new Set((Array.isArray(x) ? (x as unknown[]) : []).filter(ok))];
}

/** The hashes of `CellMap.copies`: sha1 in hex, no repeats. Anything else is dropped; none is not a broken map. */
function asCopies(x: unknown): string[] {
  const ok = (k: unknown): k is string => typeof k === 'string' && /^[0-9a-f]{40}$/.test(k);
  return [...new Set((Array.isArray(x) ? (x as unknown[]) : []).filter(ok))];
}

/** `CellMap.seen`: three unit lines at most, the unit name and the signers, all strings. Anything else = none. */
export function asSeen(x: unknown): MapSeen | null {
  if (!isObj(x) || !Array.isArray(x.unit)) return null;
  const text = (v: unknown): v is string => typeof v === 'string';
  if (!x.unit.every(text) || !text(x.unitName) || !text(x.commander) || !text(x.sergeant)) return null;
  return { unit: x.unit.slice(0, 3), unitName: x.unitName, commander: x.commander, sergeant: x.sergeant };
}

const KINDS: readonly unknown[] = ['hkai', 'services', 'outs'];

function asMap(m: unknown): CellMap | null {
  if (!isObj(m) || typeof m.id !== 'string' || !KINDS.includes(m.kind)) return null;
  if (typeof m.sheet !== 'string' || typeof m.hash !== 'string' || !m.hash || !Array.isArray(m.slots)) return null;
  const slots = m.slots.map(asSlot);
  // one broken cell (or a cell kind of a newer version) makes the whole map unusable: half a map would leave cells stale
  if (slots.some((slot) => !slot)) return null;
  const ops = asRowOps(m.ops);
  if (!ops) return null;
  const heads = asHeads(m.heads);
  const grow = asGrowLists(m.grow);
  const keep = asKeep(m.keep);
  const skipSeen = asSkipSeen(m.skipSeen, m.skip);
  const copies = asCopies(m.copies);
  const seen = asSeen(m.seen);
  return {
    id: m.id,
    kind: m.kind as CellMap['kind'],
    ...(typeof m.phase === 'string' ? { phase: m.phase } : {}),
    name: typeof m.name === 'string' ? m.name : '',
    sheet: m.sheet,
    hash: m.hash,
    done: m.done === true,
    slots: slots as MapSlot[],
    ...(Array.isArray(m.skip) && m.skip.length
      ? { skip: m.skip.filter((k): k is string => typeof k === 'string') }
      : {}),
    ...(skipSeen.length ? { skipSeen } : {}),
    ...(keep.length ? { keep } : {}),
    ...(ops.length ? { ops } : {}),
    ...(heads.length ? { heads } : {}),
    ...(grow.length ? { grow } : {}),
    ...(copies.length ? { copies } : {}),
    ...(m.dnBoth === true ? { dnBoth: true as const } : {}),
    ...(seen ? { seen } : {}),
  };
}

/** The part of the settings that reads maps: the stored maps and, for the seat alias, the duties of the forms. */
type MapSettings = Omit<Partial<Settings>, 'cellMaps'> & { cellMaps?: unknown };

/**
 * A services map saved with the keys of a new version of a service (the screen once offered them, P-199): its seats are
 * read at the same place of the first version, where the people of the day are. Other keys stay as they are.
 */
function withAlias(m: CellMap, settings: MapSettings): CellMap {
  if (m.kind !== 'services' || !Array.isArray(settings.blocks)) return m;
  const alias = seatAlias(settings as Settings, m.phase || settings.phase || 'sven');
  if (!alias.size) return m;
  const key = (k: string): string => alias.get(k) ?? k;
  const keys = (list?: string[]): string[] | undefined => list && [...new Set(list.map(key))];
  const slots = m.slots.map((slot) => (slot.t === 'seat' && alias.has(slot.k) ? { ...slot, k: key(slot.k) } : slot));
  const skip = keys(m.skip);
  const skipSeen = keys(m.skipSeen);
  return { ...m, slots, ...(skip ? { skip } : {}), ...(skipSeen ? { skipSeen } : {}) };
}

/**
 * The maps of the settings that can be read whole. A map with a broken cell, or from a newer version, is left out; it
 * stays in the settings untouched. A seat saved with the key of a new version of a service reads with the key of the
 * first version (`withAlias`): the stored map does not change.
 */
export function cellMapsOf(settings: MapSettings | undefined): CellMap[] {
  const stored = Array.isArray(settings?.cellMaps) ? (settings.cellMaps as unknown[]) : [];
  return stored
    .map(asMap)
    .filter((m): m is CellMap => !!m)
    .map((m) => withAlias(m, settings!));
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

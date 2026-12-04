// Template map («Χάρτης προτύπου»): for a form of another unit the app keeps WHAT goes into EVERY cell.
//
// Purpose: the checked map (`CellMap`), its reading from the settings (`cellMapsOf`, `cellMapFor`), the value of every
//   map cell for a day (`mapValues`) and the seats that have a person but no cell (`seatsWithoutCell`).
// Does NOT: read or write a file (main/shared/forms/cellFill.ts does), find tables or read the words of a form, or make a
//   map (the screens of the next steps do).
// Owner layer: core/excel-in (pure).
// Why: the old paths read the words of the form again on every export and guessed where each value goes; a wrong guess
//   damaged the unit's form. The map is made once; the export writes only its cells, so the layout of the form (across,
//   down, two tables, the unit's own words) does not matter. A count cell uses the rules of hkRules.ts (the same numbers
//   as `hkaiCounts`); a seat cell holds the person of one service seat of the day (`guards[date][k]`); a text cell holds a
//   text of the form that changes with the day (the title with the date); a list cell holds the i-th person of a state
//   (hospital, attached elsewhere...), for the lists of people below the services.
// Covering test: test/cell-map.test.ts.
import type { AppState } from '../model/state';
import type { Phase } from '../model/duty';
import { DOW_FULL, dmy, parseD, type ISODate } from '../lib/dates';
import { fullName, type Person } from '../model/person';
import { hkOn } from '../model/settingsAccess';
import { rankTxt } from '../people/ranks';
import { hkaiClassify } from '../duty/hkaiCount';
import { seatMap } from '../duty/indexes';
import { buildLexicon } from './lexicon';
import { STATE_TARGETS, stateWho } from './listSvc';
import { asColRule, asRowRule, HkEngine, type ColRule, type RowRule } from './hkRules';

/** The parts of a person a seat cell can hold. `who` = rank + full name, `name` = full name. */
export const SEAT_PARTS = ['who', 'name', 'last', 'first', 'rank'] as const;
/** One of `SEAT_PARTS`. */
export type SeatPart = (typeof SEAT_PARTS)[number];

/**
 * One cell of a map. `ref` is an A1 reference («E10»); `sheet` only when the cell is on another sheet than the map's.
 * A count cell is empty when the count is 0, unless `zero` asks for a written 0. A text cell may hold the words of
 * `MAP_WORDS`. A list cell is person number `i` (from 0) of the state `state` (a value of `STATE_TARGETS`, «st:NOS»).
 */
export type MapSlot = { ref: string; sheet?: string } & (
  | { t: 'count'; row: RowRule; col: ColRule; zero?: boolean }
  | { t: 'seat'; k: string; part: SeatPart }
  | { t: 'text'; text: string }
  | { t: 'list'; state: string; i: number; part: SeatPart }
);

/**
 * A checked template map. `hash` = sha1 of the file it was made for: another file, or the same file after a change,
 * is not filled with it. `done` = the user answered for every cell; a map that is not done writes nothing.
 * `skip` = the seats the user said are not on this form: the export does not warn about them.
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
  if (x.t === 'text' && typeof x.text === 'string' && x.text.trim()) return { ...at, t: 'text', text: x.text };
  if (x.t === 'list') return asListSlot(at, x);
  return null;
}

function asListSlot(at: { ref: string; sheet?: string }, x: Record<string, unknown>): MapSlot | null {
  const knownState = typeof x.state === 'string' && STATE_TARGETS.some((target) => target.value === x.state);
  const index = Number.isInteger(x.i) && (x.i as number) >= 0;
  if (!knownState || !index || !SEAT_PARTS.includes(x.part as SeatPart)) return null;
  return { ...at, t: 'list', state: x.state as string, i: x.i as number, part: x.part as SeatPart };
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
  return map.slots.map((slot) => {
    const at = { sheet: slot.sheet || map.sheet, ref: slot.ref };
    if (slot.t === 'count') {
      const n = counts().count(slot.row, slot.col);
      return { ...at, value: n || (slot.zero ? 0 : null) };
    }
    if (slot.t === 'text') return { ...at, value: mapText(slot.text, date) };
    const person =
      slot.t === 'list'
        ? inState(slot.state)[slot.i]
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

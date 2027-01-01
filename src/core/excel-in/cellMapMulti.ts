// One list of the unit's form fed by MANY states (PC.3, mockup C6): «ΝΟΣΟΚΟΜΕΙΟ-ΕΥ» lists the men in hospital and the men on Ε.Υ.
//
// Purpose: the reading and the stored form of the optional fields of a list cell (`more`, `mix`, `tag`: `readSource`,
//   `storedMulti`), the choices of the tick list (`pickStates`, `moveState`, `sourceFields`), the proposal from a heading
//   «Α-Β» or «Α/Β» (`headStates`) and the sample under the tick list (`multiPlan`).
// Does NOT: find the people (`listRows` of cellMapLists.ts does, for the export, the trial and the sample alike), draw
//   anything, or read the settings (cellMapRead.ts calls `readSource`).
// Owner layer: core/excel-in (pure).
// Why: ONE state ticked = the map of today, nothing new is stored. Two or more states: the cell keeps `state` = the first
//   one and `more` = the others in order. A version before PC.3 reads `state` only and would write the people of the first
//   state alone, so the stored cell has `state: 'multi:<first>'`, a source its reader does not know: it refuses the whole
//   map (the same way as `part: 'combo'` of PC.2). In memory the cell keeps the plain first state, and every place that
//   groups the cells of a list uses `listKey` (cellMapLists.ts), so the cells of the list stay together.
// Covering test: test/pc3-states.test.ts.
import type { ISODate } from '../lib/dates';
import { upper } from '../lib/text';
import type { AppState } from '../model/state';
import { isBedSource } from './cellMapBeds';
import { isListState, MAX_STATES, listLabel, oneRows } from './cellMapLists';
import type { MapSlot, MultiFields } from './cellMapTypes';
import { STATE_TARGETS } from './listSvc';
import { nk } from './listCommon';

/** The prefix of the stored `state` of a list of many states. */
export const MULTI_STORED = 'multi:';

/** A list cell of the map. */
type ListCell = Extract<MapSlot, { t: 'list' }>;

/**
 * The source of a stored list cell and its optional fields.
 * @returns null when they cannot be read (the map is not used); else `state` (the first state) and the fields of a list of
 *   many states (none for a list of one state)
 */
export function readSource(x: Record<string, unknown>): { state: string; fields: MultiFields } | null {
  const raw = x.state;
  if (typeof raw !== 'string') return null;
  const stored = raw.startsWith(MULTI_STORED);
  const state = stored ? raw.slice(MULTI_STORED.length) : raw;
  if (!isListState(state)) return null;
  if (x.more == null) return stored ? null : { state, fields: {} };
  const more = x.more;
  if (!Array.isArray(more) || !more.length || more.length >= MAX_STATES || !more.every(isListState)) return null;
  if (new Set([state, ...more]).size !== more.length + 1) return null;
  // a list of beds is never joined with other sources
  if ([state, ...more].some(isBedSource)) return null;
  return {
    state,
    fields: {
      more: more as string[],
      ...(x.mix === true ? { mix: true as const } : {}),
      ...(x.tag === true ? { tag: true as const } : {}),
    },
  };
}

/** The map as it is saved in the settings: a list cell of many states has `state: 'multi:<first>'` (see the file header). */
export function storedMulti<M extends { slots: MapSlot[] }>(map: M): M {
  if (!map.slots.some((slot) => slot.t === 'list' && slot.more?.length)) return map;
  const slots = map.slots.map((slot) =>
    slot.t === 'list' && slot.more?.length ? { ...slot, state: MULTI_STORED + slot.state } : slot,
  );
  return { ...map, slots };
}

/** The many-state fields of a list cell (nothing for a list of one state), for a cell made next to it. */
export const multiOf = (slot: MultiFields): MultiFields =>
  slot.more?.length
    ? { more: slot.more, ...(slot.mix ? { mix: true as const } : {}), ...(slot.tag ? { tag: true as const } : {}) }
    : {};

/** The fields of a list cell for the ticked states, in order: one state = a plain cell, as before PC.3. */
export function sourceFields(states: string[], mix: boolean, tag: boolean): Pick<ListCell, 'state'> & MultiFields {
  const [first, ...more] = states;
  return more.length
    ? { state: first, more, ...(mix ? { mix: true as const } : {}), ...(tag ? { tag: true as const } : {}) }
    : { state: first };
}

/** The ticked states after the user pressed `value`: ticked goes out, not ticked goes to the end (at most `MAX_STATES`). */
export const pickStates = (states: string[], value: string): string[] =>
  // a list of beds stands alone
  isBedSource(value) || (states.some(isBedSource) && !states.includes(value))
    ? [value]
    : states.includes(value)
      ? states.length > 1
        ? states.filter((one) => one !== value)
        : states
      : states.length < MAX_STATES
        ? [...states, value]
        : states;

/** The ticked states with `value` one place up (`dir` -1) or down (1). */
export function moveState(states: string[], value: string, dir: -1 | 1): string[] {
  const at = states.indexOf(value);
  const to = at + dir;
  if (at < 0 || to < 0 || to >= states.length) return states;
  const next = [...states];
  [next[at], next[to]] = [next[to], next[at]];
  return next;
}

/** The ticked states of a list cell, in order. */
export const statesOf = (slot: { state: string } & MultiFields): string[] => [slot.state, ...(slot.more || [])];

/** The name of a source in a few letters: «Νοσοκομείο», «Ε.Υ» (the label without the words in brackets). */
export const shortState = (state: string): string => listLabel(state).replace(/ \(.*$/, '');

const STATE_STRICT: [string, RegExp][] = [
  ['st:APS', /^(ΑΠΕΣΠΑΣΜΕΝΟΙ|ΑΠΟΣΠΑΣΜΕΝΟΙ|ΑΠΟΣΠΑΣΗ|ΑΠΟΣΠΑΣΕΙΣ)$/],
  ['st:NOS', /^(ΝΟΣΟΚΟΜΕΙΟ|ΝΟΣΟΚΟΜΕΙΑ|ΝΟΣΗΛΕΥΟΜΕΝΟΙ|ΝΟΣ|ΝΟΣΗΛΕΙΑ)$/],
  ['st:EY', /^(Ε Υ|ΕΥ|ΕΛΕΥΘΕΡΟΙ ΥΠΗΡΕΣΙΑΣ)$/],
  ['st:EA', /^(Ε Α|ΕΑ|ΕΛΕΥΘΕΡΟΙ ΑΣΚΗΣΕΩΝ)$/],
  ['st:EO', /^(Ε Ο|ΕΟ|ΕΛΕΥΘΕΡΟΙ ΟΡΘΟΣΤΑΣΙΑΣ)$/],
  ['st:STEP', /^(ΣΤΕΠ)$/],
  ['st:PUN', /^(ΤΙΜΩΡΗΜΕΝΟΙ|ΤΙΜΩΡΙΕΣ|ΠΟΙΝΕΣ)$/],
  ['st:LEAVE', /^(ΑΔΕΙΟΥΧΟΙ|ΣΕ ΑΔΕΙΑ|ΑΔΕΙΕΣ)$/],
  ['st:SICK', /^(ΑΝΑΡΡΩΤΙΚΗ|ΑΝΑΡΡΩΤΙΚΕΣ)$/],
  ['st:ADIK', /^(ΑΓΝΟΟΥΜΕΝΟΙ|ΛΙΠΟΤΑΚΤΕΣ)$/],
];

/**
 * The states a heading «Α-Β» or «Α/Β» names («ΝΟΣΟΚΟΜΕΙΟ-ΕΥ», «ΕΥ/ΕΑ»): the text is cut at «-» and «/», and ONLY when every part
 * is a known state word (the exact word, not a word inside a phrase) are the states given.
 * @returns the states in the order of the heading, or null for a heading that is not such a pair
 */
export function headStates(label: string): string[] | null {
  // the same normalisation as the key of a block of the old detection: accents and dots go, «Ε.Υ» = «Ε Υ»
  const parts = label.split(/\s*[-–—/]\s*/).map((part) =>
    nk(part)
      .replace(/[^\p{L}\d ]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim(),
  );
  if (parts.length < 2 || parts.length > MAX_STATES) return null;
  const states = parts.map((part) => STATE_STRICT.find(([, re]) => re.test(part))?.[0]);
  const known = states.filter((one): one is string => !!one && STATE_TARGETS.some((t) => t.value === one));
  return known.length === parts.length && new Set(known).size === known.length ? known : null;
}

/** One line of the sample under the tick list. */
export interface PlanRow {
  /** The id of the person (a key for the screen). */
  id: number;
  /** Rank, last name and the first letter of the first name, in capitals. */
  name: string;
  /** The state he came from and the day his status ends («Ε.Υ ως 18/12»; open statuses have no end). */
  text: string;
}

/** What the sample says about a day: the lines, how many cells the list has and the men who are in two ticked states. */
export interface Plan {
  rows: PlanRow[];
  people: number;
  cells: number;
  /** «Ο ΣΤΡ Χ έχει και Ε.Υ: μπαίνει μία φορά, στο Νοσοκομείο.», one for each such man. */
  notes: string[];
}

const nameOf = (p: { rank: string; last: string; first: string }): string =>
  upper(p.rank + ' ' + p.last + (p.first ? ' ' + p.first.slice(0, 1) + '.' : '')).trim();

/**
 * The sample of the list `slot` (a list cell, the first of its list) for day `d`, made from the same `listRows` rows the
 * export writes, so the sample never disagrees with the paper.
 * @param cells how many rows (cells with a name) the list has in the map
 */
export function multiPlan(
  s: AppState,
  d: ISODate,
  rows: { p: { id: number; rank: string; last: string; first: string }; src?: string; to: string; bed?: string }[],
  states: string[],
  cells: number,
): Plan {
  const first = new Map(rows.map((row) => [row.p.id, row.src] as const));
  const notes = states.flatMap((one) =>
    oneRows(s, d, one).flatMap(({ p }) => {
      const kept = first.get(p.id);
      return kept && kept !== one
        ? ['Ο ' + nameOf(p) + ' έχει και ' + shortState(one) + ': μπαίνει μία φορά, στο ' + shortState(kept) + '.']
        : [];
    }),
  );
  return {
    rows: rows.map((row) => ({
      id: row.p.id,
      // a list of beds says the number of the level, then who is on it
      name: row.bed ? (row.bed + ' ' + nameOf(row.p)).trim() : nameOf(row.p),
      text: row.bed ? '' : shortState(row.src || states[0]) + (row.to ? ' ως ' + row.to.slice(0, 5) : ''),
    })),
    people: rows.length,
    cells,
    notes,
  };
}

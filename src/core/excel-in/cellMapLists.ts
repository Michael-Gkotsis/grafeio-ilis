// The name lists of the template map (step 5, Michael 4/12).
//
// Purpose: which people a list has on the day of the form (`listRows`) and what each of its columns writes
//   (`morePart`); the sources a list cell may name (`isListState`, `listLabel`, `listGroups`) and the columns next to
//   rank and name (`MORE_PARTS`).
// Does NOT: write a file, find a list on a sheet (main/cellMapOuts.ts proposes them), or add rows to a list
//   (main/shared/forms/cellListGrow.ts does).
// Owner layer: core/excel-in (pure).
// Why: a form of another unit also has lists of names that are not seats of a service: the Εξοδούχοι and the
//   Παραμένοντες of the day, the people of a state, the soldiers of a room. The sources are `st:NOS`… = a state
//   (`STATE_TARGETS`), `out:OUT` / `out:STAY` = the outs and the stayers of the day as the app's own form gives them
//   (with «Αυτόματοι εξοδούχοι» when they are on), `room:3` = the soldiers of room 3 who are in the strength that day,
//   `beds:3` / `beds:c:<plan>` = the levels of the beds of a drawn θάλαμος (cellMapBeds.ts).
//   A version of the app before step 5 cannot read a map with such a list or column and does not use it at all
//   (`cellMapsOf`), the same as with the new rows of step 4b.
//   PC.3: a list cell may take people from SEVERAL states. Every place that groups list cells uses the LIST KEY
//   (`listKey`: the states joined with «+», «~mix» at the end for the order of the Δυναμολόγιο), which is the plain
//   source for a list of one state, so a map of today keeps its keys. `listRows` reads a key of many states.
// Covering test: test/cell-map-lists.test.ts, test/cell-map-outs.test.ts, test/pc3-states.test.ts.
import { addDays, dmy, type ISODate } from '../lib/dates';
import { upper } from '../lib/text';
import type { Person } from '../model/person';
import type { WhoRef } from '../model/roomPlan';
import type { Settings } from '../model/settings';
import { roomCfg } from '../model/settingsAccess';
import { roomLong } from '../model/roomNames';
import type { AppState } from '../model/state';
import { strengthOn } from '../duty/indexes';
import { byName } from '../hkai/hkaiText';
import { withAutoOuts } from '../outs/autoOut';
import { outsNote } from '../outs/outsNote';
import { dayTimes } from '../outs/dayTimes';
import { outsAndStay } from '../outs/outsStay';
import { retFor } from '../outs/returns';
import { statusLbl } from '../people/kinds';
import { codeOfStatus } from '../statuses/dayCode';
import { bedGroup, bedLabel, bedRows, isBedSource } from './cellMapBeds';
import { STATE_TARGETS, stateHits } from './listSvc';

/**
 * The lists of the Εξοδούχοι form: who is out and who stays in; and two cuts of the outs: only the ΔΝ, and the outs
 * without the ΔΝ (A4, Michael 6/12: a unit form has one list for each).
 */
export const OUT_LISTS = [
  { value: 'out:OUT', label: 'Εξοδούχοι' },
  { value: 'out:STAY', label: 'Παραμένοντες' },
  { value: 'out:DN', label: 'Διανυκτερεύοντες (ΔΝ)' },
  { value: 'out:EXIT', label: 'Εξοδούχοι χωρίς ΔΝ' },
] as const;

const ROOM = /^room:([1-9]\d?)$/;

/** The room number of a `room:<n>` source (1–99), or null for any other source. */
export const roomOf = (state: string): number | null => {
  const found = ROOM.exec(state);
  return found ? Number(found[1]) : null;
};

/** True for a source a list cell may name: a state of `STATE_TARGETS`, `out:OUT`, `out:STAY` or `room:<n>`. */
export const isListState = (value: unknown): value is string =>
  typeof value === 'string' &&
  (STATE_TARGETS.some((target) => target.value === value) ||
    OUT_LISTS.some((list) => list.value === value) ||
    ROOM.test(value) ||
    isBedSource(value));

/** The optional fields of a list cell that make it a list of many states (PC.3). */
export interface MultiFields {
  /** The other states, in order (`state` is the first). */
  more?: string[];
  /** All the people together in the order of the Δυναμολόγιο, not state by state. */
  mix?: true;
  /** The code of his state after the name: «ΣΤΡ ΑΛΦΑ (ΝΟΣ)». */
  tag?: true;
}

/** The most states one list may take people from. */
export const MAX_STATES = 6;
const MIX = '~mix';

/**
 * The key of the list a cell belongs to: its source, or for a list of many states the sources joined with «+» (and
 * «~mix»). Cells with the same key are the rows of ONE list, so `listRank`, the rows to grow and the summaries need no
 * other change.
 */
export const listKey = (slot: { state: string } & MultiFields): string =>
  slot.more?.length ? [slot.state, ...slot.more].join('+') + (slot.mix ? MIX : '') : slot.state;

/** The sources of a list key, in order. */
export const keyStates = (key: string): string[] => key.replace(MIX, '').split('+');
/** True when the order of the key is the order of the Δυναμολόγιο. */
export const keyMixed = (key: string): boolean => key.endsWith(MIX);

/** True for a source or a key of many sources, each one known and no one twice. */
export const isListKey = (value: unknown): value is string => {
  if (typeof value !== 'string') return false;
  const states = keyStates(value);
  return states.length <= MAX_STATES && states.every(isListState) && new Set(states).size === states.length;
};

/** The Greek name of a list source, for the screen and the warnings of the export. */
export const listLabel = (state: string): string => {
  if (state.includes('+') || state.endsWith(MIX)) return keyStates(state).map(listLabel).join(' + ');
  if (isBedSource(state)) return bedLabel(state);
  const known =
    STATE_TARGETS.find((target) => target.value === state)?.label ||
    OUT_LISTS.find((list) => list.value === state)?.label;
  const room = roomOf(state);
  return known || (room != null ? 'Θάλαμος ' + room : state);
};

/** The lists the screen offers, in groups. The rooms are as many as the settings have (at most 99). */
export function listGroups(
  settings: Pick<Settings, 'rooms'>,
  roomPlans?: AppState['roomPlans'],
): { label: string; items: { value: string; label: string }[] }[] {
  const count = Math.max(0, Math.min(99, roomCfg(settings).n));
  const rooms = Array.from({ length: count }, (_, i) => ({
    value: 'room:' + (i + 1),
    label: roomLong(settings, i + 1),
  }));
  const beds = bedGroup(settings, roomPlans);
  return [
    { label: 'Εξοδούχοι', items: [...OUT_LISTS] },
    { label: 'Καταστάσεις', items: STATE_TARGETS.map((target) => ({ value: target.value, label: target.label })) },
    { label: 'Θάλαμοι', items: rooms },
    ...(beds.length ? [{ label: 'Κρεβάτια', items: beds }] : []),
  ];
}

/** The columns a list cell can hold next to rank and name (`SEAT_PARTS`). */
export const MORE_PARTS = [
  'aa',
  'spec',
  'father',
  'room',
  'phone',
  'asm',
  'si',
  'sub',
  'from',
  'to',
  'note',
  'ret',
  'bed',
  'locker',
] as const;
/** One of `MORE_PARTS`. */
export type MorePart = (typeof MORE_PARTS)[number];

/** The Greek name of each column of `MORE_PARTS`, for the screen. */
export const MORE_LABEL: Record<MorePart, string> = {
  aa: 'Α/Α (1, 2, 3…)',
  spec: 'Ο/Σ (ειδικότητα)',
  father: 'Πατρώνυμο',
  room: 'Θάλαμος',
  phone: 'Τηλέφωνο',
  asm: 'ΑΣΜ',
  si: 'Σ.Ι.',
  sub: 'Ίλη / Λόχος',
  from: 'Από (ημερομηνία)',
  to: 'Έως (ημερομηνία)',
  note: 'Παρατηρήσεις',
  ret: 'Ώρα επιστροφής',
  bed: 'Κρεβάτι',
  locker: 'Φοριαμός',
};

/** True for a column of `MORE_PARTS`. */
export const isMorePart = (value: unknown): value is MorePart => (MORE_PARTS as readonly unknown[]).includes(value);

/**
 * One person of a list. `from` / `to` = the days (dd/mm/yyyy) of the status that puts him in the list, only for a state
 * list (`to` is empty for a status with no end); `note` = the remark the app's own form writes for him.
 */
export interface ListRow {
  p: Person;
  from: string;
  to: string;
  note: string;
  /** The return time (HH:MM) of an exit, '' for a state or a room list. */
  ret: string;
  /** The code of his state (a list of many states only), for the tag after the name. */
  code?: string;
  /** A level of a list of beds: its number, and who is on it (missing = nobody; `p` is then empty). */
  bed?: string;
  who?: WhoRef;
  /** The source he came from (a list of many states only). */
  src?: string;
}

const OUT_SOURCES: string[] = OUT_LISTS.map((list) => list.value);

/**
 * The return time of an exit: the time of his own return (a correction, a leave that ends, the rule of the ΔΝ), else the
 * time of the day (`fallback`: the return of the outs, or of the ΔΝ). A return that does not come (`open`) has none.
 */
function returnTime(s: AppState, d: ISODate, pid: number, fallback: string): string {
  const own = retFor(s, pid, d);
  return own ? (own.open ? '' : own.time || fallback) : fallback;
}

/**
 * The people of the list `state` on day `d`, in the order the form shows them: the outs and the stayers as the app's
 * Εξοδούχοι form (by room, then name; `out:DN` / `out:EXIT` keep that order), a room by name, a state by last name.
 */
export function listRows(s: AppState, d: ISODate, state: string): ListRow[] {
  const states = keyStates(state);
  if (states.length === 1 && !keyMixed(state)) return oneRows(s, d, state);
  // PC.3: a man is in the list ONCE, in the first state that has him (the rule of PR 2.5); his row keeps the days of that status
  const seen = new Set<number>();
  const rows = states.flatMap((one) => {
    const codes = codesOf(s, d, one);
    return oneRows(s, d, one).flatMap((row) =>
      seen.has(row.p.id)
        ? []
        : (seen.add(row.p.id), [{ ...row, src: one, code: codes.get(row.p.id) ?? upper(listLabel(one)) }]),
    );
  });
  if (!keyMixed(state)) return rows;
  const place = new Map(s.people.map((person, i) => [person.id, i] as const));
  return [...rows].sort((a, b) => (place.get(a.p.id) ?? 0) - (place.get(b.p.id) ?? 0));
}

/** The code of the status of each man of a state list (a source that is not a state has none: the tag uses its name). */
const codesOf = (s: AppState, d: ISODate, state: string): Map<number, string> =>
  new Map(stateHits(s, d, state).map(({ p, st }) => [p.id, codeOfStatus(st, s.settings.lists)] as const));

/** The people of ONE source (see `listRows`). */
export function oneRows(s: AppState, d: ISODate, state: string): ListRow[] {
  if (OUT_SOURCES.includes(state)) {
    // the virtual exits of «Αυτόματοι εξοδούχοι» count here as they do in the app's own form
    const withAuto = withAutoOuts(s, d);
    const { outs, stay } = outsAndStay(withAuto, d);
    if (state === 'out:STAY')
      return stay.map((stayer) => ({ p: stayer.p, from: '', to: '', note: stayer.note, ret: '' }));
    // the ΔΝ return of the exits of day d is kept on day d+1 (the screen says «η επιστροφή ΔΝ» of the next day)
    const times = dayTimes(s, d);
    const backDn = dayTimes(s, addDays(d, 1)).backDn;
    return outs
      .filter((out) => state === 'out:OUT' || (state === 'out:DN') === (out.st.type === 'DN'))
      .map((out) => ({
        p: out.p,
        from: '',
        to: '',
        note: outsNote(withAuto, d, out.p.id, out.st),
        ret: returnTime(withAuto, d, out.p.id, out.st.type === 'DN' ? backDn : times.backOut),
      }));
  }
  if (isBedSource(state)) return bedRows(s, state);
  const room = roomOf(state);
  if (room != null)
    return strengthOn(s, d)
      .filter((person) => person.room === room)
      .sort(byName)
      .map((p) => ({ p, from: '', to: '', note: '', ret: '' }));
  return stateHits(s, d, state).map(({ p, st }) => ({
    p,
    from: dmy(st.from),
    to: st.open ? '' : dmy(st.to),
    note: upper(statusLbl(st, s.settings.lists)),
    ret: '',
  }));
}

/**
 * What a column of `MORE_PARTS` writes for person number `n` (from 0) of the list.
 * @returns '' when the cell goes out empty
 */
export function morePart(row: ListRow, part: MorePart, n: number): string | number {
  const person = row.p;
  switch (part) {
    case 'aa':
      return n + 1;
    case 'spec':
      return person.spec || '';
    case 'father':
      return person.father || '';
    case 'room':
      return person.room ?? '';
    case 'phone':
      return person.phone || '';
    case 'asm':
      return person.asm || '';
    case 'si':
      return person.si || '';
    case 'sub':
      return person.sub || '';
    case 'from':
      return row.from;
    case 'to':
      return row.to;
    case 'ret':
      return row.ret;
    case 'bed':
      return row.bed || '';
    case 'locker':
      return ''; // written from the κάτοψη by cellMap.ts
    default:
      return row.note;
  }
}

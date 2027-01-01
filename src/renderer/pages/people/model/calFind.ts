// Search and filters of Στρατιώτες › «Ημερολόγιο μήνα» (PE.2, Michael 15/12): pure rules.
// Purpose: `calFindOf` (the route params → a `CalFind`), `filterCalRows` (the rows that match), `stateCounts` (the
//   number behind each choice of «Κατάσταση»), `roomChoices` / `rankChoices` (the choices of the two selects) and `refDay`.
// Does NOT: draw, read the store, or touch the Excel and the print (they always get ALL the rows of the month).
// Owner layer: renderer/pages/people (model). Why: one place for the match rules, so the screen and its test agree.
// @decision Michael 15/12: the filters are screen state (route params `calq`, `calroom`, `calrank`, `calst`): kept while
//   the app is open, clean after a restart; nothing is saved.
// Covering test: test/pe2-cal-find.test.ts.
import type { CalRow } from '../../../../core/cadre/monthCal';
import type { ISODate } from '../../../../core/lib/dates';
import { normGreek } from '../../../../core/lib/text';
import type { OwnField } from '../../../../core/model/ownField';
import { isOwnFilter, ownMatch } from '../../../../core/people/ownFilter';
import { ownWords } from '../../../../core/people/ownSearch';
import { coversDay, TYPES, type Status } from '../../../../core/model/status';
import { moveStatus } from '../../../../core/people/kinds';
import type { FindOption } from '../../../shared/ui';
import { roomName, type RoomsIn } from '../../../../shared/domain';

/** The choices of «Κατάσταση»; '' = Όλοι. */
export type CalState = '' | 'present' | 'leave' | 'med' | 'skip' | 'noduty' | 'duty';
/** The search text and the three filters. Empty string = off. */
export interface CalFind {
  q: string;
  room: string;
  rank: string;
  st: CalState;
  /** An `own:` filter key (core/people/ownFilter.ts); missing = off. */
  own?: string;
}

/** The words of the «Κατάσταση» choices, in the order of the select. */
export const STATE_WORDS: [CalState, string][] = [
  ['', 'Όλοι'],
  ['present', 'Παρόντες σήμερα'],
  ['leave', 'Σε άδεια'],
  ['med', 'Με ιατρικό'],
  ['skip', 'Με εξαίρεση'],
  ['noduty', 'Χωρίς υπηρεσία τον μήνα'],
  ['duty', 'Με υπηρεσία σήμερα'],
];
/** The choices of «Κατάσταση» for the open functions: a choice about a closed function is left out. */
export function stateWords(show: { guard: boolean; leave: boolean; med: boolean }): [CalState, string][] {
  const need: Partial<Record<CalState, boolean>> = {
    leave: show.leave,
    med: show.med,
    skip: show.guard,
    noduty: show.guard,
    duty: show.guard,
  };
  return STATE_WORDS.filter(([st]) => need[st] !== false);
}

const STATES = new Set<string>(STATE_WORDS.map((x) => x[0]));

/** The filters from the route params; a wrong value is the same as no value. */
export function calFindOf(params: Record<string, unknown>): CalFind {
  const str = (v: unknown) => (typeof v === 'string' ? v : '');
  const st = str(params.calst);
  const own = str(params.calown);
  return {
    ...(isOwnFilter(own) && { own }),
    q: str(params.calq),
    room: /^\d+$/.test(str(params.calroom)) ? str(params.calroom) : '',
    rank: str(params.calrank),
    st: STATES.has(st) ? (st as CalState) : '',
  };
}

/** Is any filter or the search on? */
export const findOn = (f: CalFind): boolean => !!(f.q.trim() || f.room || f.rank || f.st || f.own);

/**
 * The day that «Κατάσταση» is judged on: today when the month shown holds it, else the 1st of the month.
 * @param days - the ISO days of the month shown
 * @returns the index in `days`
 */
export const refDay = (days: ISODate[], today: ISODate): number => Math.max(0, days.indexOf(today));

/** The people who have a leave and the people who have a medical record on the day `d` (a move reason is neither). */
export interface DayFacts {
  leave: Set<number>;
  med: Set<number>;
  /** The grid does not draw some absences (a closed function): they still keep a man out of «Παρόντες». */
  hidden?: boolean;
}

/** The leave / medical facts of the day `d`, from the statuses of the state (one pass). */
export function dayFacts(statuses: Status[], d: ISODate): DayFacts {
  const facts: DayFacts = { leave: new Set(), med: new Set() };
  for (const t of statuses) {
    if (!coversDay(t, d) || moveStatus(t)) continue;
    const cat = TYPES[t.type]?.cat;
    if (cat === 'abs') facts.leave.add(t.pid);
    else if (cat === 'med') facts.med.add(t.pid);
  }
  return facts;
}

/** Does the soldier match the search? Surname, first name, ΑΣΜ, his own fields, or the code of a seat he holds in the month. */
function matchQuery(row: CalRow, key: string, own: ReadonlyMap<string, string>): boolean {
  if (!key) return true;
  const p = row.p;
  return (
    normGreek(p.last + ' ' + p.first).includes(key) ||
    normGreek(p.asm).includes(key) ||
    !!own.get('p:' + p.id)?.includes(key) ||
    row.cells.some((c) => c.kind === 'duty' && normGreek(c.text).includes(key))
  );
}

/** Does the soldier fit the choice of «Κατάσταση» on the day with index `ref`? */
function matchState(row: CalRow, st: CalState, ref: number, facts: DayFacts): boolean {
  const cell = row.cells[ref];
  switch (st) {
    case 'present':
      return cell?.kind !== 'abs' && !(facts.hidden && (facts.leave.has(row.p.id) || facts.med.has(row.p.id)));
    case 'leave':
      return facts.leave.has(row.p.id);
    case 'med':
      return facts.med.has(row.p.id);
    case 'skip':
      return row.cells.some((c) => c.skip);
    case 'noduty':
      return row.total === 0;
    case 'duty':
      return cell?.kind === 'duty';
    default:
      return true;
  }
}

/** The rows that fit the search, the room, the rank and the own field (not «Κατάσταση»). */
function matchBase(rows: CalRow[], f: CalFind, fields?: readonly OwnField[]): CalRow[] {
  const key = normGreek(f.q);
  const words = ownWords(fields, 'p');
  return rows.filter(
    (r) =>
      matchQuery(r, key, words) &&
      (!f.room || String(r.p.room) === f.room) &&
      (!f.rank || r.p.rank === f.rank) &&
      (!f.own || ownMatch(fields, f.own, 'p:' + r.p.id)),
  );
}

/**
 * The rows to draw. Order and row objects are the ones of `rows` (the row cache of the grid keeps working).
 * @param ref - the index of the day that «Κατάσταση» is judged on (`refDay`)
 * @param fields - the visible own fields of the soldiers (for `f.own`)
 */
export function filterCalRows(
  rows: CalRow[],
  f: CalFind,
  ref: number,
  facts: DayFacts,
  fields?: readonly OwnField[],
): CalRow[] {
  if (!findOn(f)) return rows;
  return matchBase(rows, f, fields).filter((r) => matchState(r, f.st, ref, facts));
}

/** How many rows each choice of «Κατάσταση» would show, with the search, the room and the rank already applied. */
export function stateCounts(
  rows: CalRow[],
  f: CalFind,
  ref: number,
  facts: DayFacts,
  fields?: readonly OwnField[],
): Record<string, number> {
  const base = matchBase(rows, f, fields);
  return Object.fromEntries(
    STATE_WORDS.map(([st]) => [st, base.reduce((n, r) => n + (matchState(r, st, ref, facts) ? 1 : 0), 0)]),
  );
}

/** The rooms of the soldiers in `rows`, in room order; empty when nobody has a room (the select is then not drawn). */
export function roomChoices(rows: CalRow[], st?: RoomsIn): FindOption[] {
  const rooms = [...new Set(rows.map((r) => r.p.room).filter((x): x is number => x != null))].sort((a, b) => a - b);
  return rooms.map((n) => ({ value: String(n), label: roomName(st, n) }));
}

/** The ranks of the soldiers in `rows`, in the order they first appear (the rows are in room and name order). */
export function rankChoices(rows: CalRow[]): FindOption[] {
  return [...new Set(rows.map((r) => r.p.rank).filter(Boolean))].map((x) => ({ value: x, label: x }));
}

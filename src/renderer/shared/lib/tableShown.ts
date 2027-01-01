// What a table may show of the functions the user closed, for records and headings.
//
// Purpose: `homed` (the heading of a column), `skipKinds` (the records a table leaves out), `thingShown` (a table of
//   one kind of thing).
// Does NOT: change the engine, a stored view, or an Excel or Word output.
// Owner layer: renderer/shared/lib (pure).
// Why: «Αναλύσεις», the condition lines and Έντυπα ask the same questions (moved from pages/tableview/model/shownCols.ts).
// Covering test: test/closed-tables.test.ts.
import type { ColDef, ThingKey, When } from '../../../core/tableview';
import { END_KINDS } from '../../../core/ends/endDays';
import type { Settings } from '../../../core/model/settings';
import { fnShown, sideShown, STATUS_FNS, type Fn } from './functions';
import { endKindsShown } from './openSide';

type Hide = Pick<Settings, 'hide'>;

/** The heading of a column: «Αιτήσεις» stands under «Άδειες» only while the leaves are open. */
export const homed = <C extends Pick<ColDef, 'id' | 'section'>>(st: Hide, col: C): C =>
  (col.id === 'pd.req' || col.id === 'pd.reqok') && !fnShown(st, 'records.leave')
    ? { ...col, section: 'Αιτήσεις' }
    : col;

/** The groups of «Κατάσταση» by the function that lists them. */
const KINDS: readonly (readonly [Fn, readonly string[]])[] = [
  ['records.med', ['Ιατρικό', 'Άλλη απουσία']],
  ['records.leave', ['Άδεια']],
  ['records.pun', ['Ποινή']],
  ['records.kin', ['Κίνηση']],
  ['records.req', ['Αίτηση']],
];

/** The status pages that list a kind of cadre absence. */
const CADRE_PAGES = ['med', 'pun', 'leave', 'kin'] as const;

/** The words of the records of «Λήξη», «Απουσία στελέχους» and «Σημείωση» that a closed function or side leaves out. */
function partWords(st: Hide): string[] {
  const shown = new Set(endKindsShown(st, END_KINDS));
  const pages = CADRE_PAGES.filter((page) => !fnShown(st, ('records.' + page) as Fn, 'c'));
  return [
    ...END_KINDS.filter((k) => !shown.has(k)).map((k) => 'end:' + k),
    ...pages.flatMap((page) => ['end:cadre:' + page, 'cabs:' + page]),
    ...(fnShown(st, 'cadre.duty', 'c') ? [] : ['cabs:noduty']),
    ...(fnShown(st, 'weapons', 'p') ? [] : ['aev:weapon', 'aev:material']),
    ...(fnShown(st, 'vehicles') ? [] : ['aev:vehicle']),
    ...(['p', 'c'] as const).filter((side) => !sideShown(st, side)).map((side) => 'side:' + side),
  ];
}

/** The records a table of things leaves out, for `When.skip`; `{}` when nothing is closed. */
export function skipKinds(st: Hide): Pick<When, 'skip'> {
  const kinds = KINDS.flatMap(([fn, words]) => (fnShown(st, fn, 'p') ? [] : words));
  const skip = [...kinds, ...partWords(st)];
  return skip.length ? { skip } : {};
}

/** A table of one kind of thing may show. */
export function thingShown(st: Hide, of: ThingKey): boolean {
  if (of === 'status') return sideShown(st, 'p') && STATUS_FNS.some((f) => fnShown(st, f, 'p'));
  // why: the history lines are of two pages; one of them is enough
  if (of === 'aev') return fnShown(st, 'weapons') || fnShown(st, 'vehicles');
  // why the soldiers: «Θάλαμος» is a word of theirs
  if (of === 'room' || of === 'bed' || of === 'locker') return sideShown(st, 'p') && fnShown(st, 'rooms');
  const FN: Record<Exclude<ThingKey, 'status' | 'aev' | 'room' | 'bed' | 'locker'>, Fn> = {
    cadre: 'cadre',
    seat: 'guard',
    weapon: 'weapons',
    place: 'weapons',
    wmove: 'weapons.moves',
    out: 'outs',
    vehicle: 'vehicles',
    material: 'weapons',
    req: 'records.req',
    smove: 'records.kin',
    end: 'ends',
    note: 'notes',
    cabs: 'cadre',
    cduty: 'cadre.duty',
    cmeas: 'cadre.measures',
  };
  // why: requests and moves are of soldiers only
  return fnShown(st, FN[of]) && (of !== 'req' && of !== 'smove' ? true : sideShown(st, 'p'));
}

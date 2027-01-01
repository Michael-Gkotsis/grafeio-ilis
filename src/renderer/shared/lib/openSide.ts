// The ends and the notes of the open functions and sides («Ρυθμίσεις › Λειτουργίες»).
//
// Purpose: `statusShown` (the words of a soldier's status may show), `openDef` (a status kind without the effects on
//   closed functions), `endKindsShown` (the kinds of «Λήξεις» that show), `openEnds` (the rows of «Λήξεις» of open functions,
//   with the people of the open side) and `openNotes` (a note about a closed side only leaves; no person = it stays).
// Does NOT: decide the rule (functions.ts does) or change data. With everything open every list is unchanged. The notes
//   it returns are copies without the hidden people: never save one back.
// Owner layer: renderer/shared/lib. Why: «Σήμερα», «Λήξεις», «Σημειώσεις» and the menu counts ask the same.
// Covering tests: test/closed-today.test.ts, test/closed-pages.test.ts.
import type { EndRow, EndWho } from '../../../core/ends/types';
import { noteLinks } from '../../../core/notes/notes';
import { cadreStatusOf } from '../../../core/cadre/cadre';
import type { Note } from '../../../core/model/records';
import type { TypeDef } from '../../../core/model/status';
import type { AppState, Status } from '../../../shared/domain';
import { cadreAbsFn, fnShown, sideShown, statusFn, type Fn, type Side } from './functions';

/** The words of a soldier's status show: its status page (or Εξοδούχοι) is open. */
export const statusShown = (settings: AppState['settings'], s: Pick<Status, 'type' | 'kind'>): boolean =>
  fnShown(settings, statusFn(s, settings.lists));

/** The status kind with only the effects on open functions: what `effects` and the questions may say. */
export function openDef(settings: AppState['settings'], t: TypeDef): TypeDef {
  const duty = fnShown(settings, 'guard');
  const outs = fnShown(settings, 'outs');
  return {
    ...t,
    noDuty: duty && t.noDuty,
    noArmed: duty && t.noArmed,
    light: duty && t.light,
    noOut: outs && t.noOut,
    kolAuto: fnShown(settings, 'hkai') && t.kolAuto,
  };
}

export const END_FN: Record<EndRow['kind'], Fn> = {
  leave: 'records.leave',
  med: 'records.med',
  pun: 'records.pun',
  move: 'records.kin',
  cadre: 'records.kin',
  measure: 'cadre.measures',
  apal: 'records.leave',
  esso: 'people',
  skip: 'guard.skips',
  tap: 'records.leave',
  discharge: 'people',
  absence: 'records.med',
  // an own field belongs to no function: the side of each person decides
  own: 'ends',
};

/** The kinds of «Λήξεις» whose function and side are open (an absence of the cadre may be on any status page). */
export function endKindsShown(settings: Pick<AppState['settings'], 'hide'>, kinds: readonly EndRow['kind'][]): EndRow['kind'][] {
  return kinds.filter((k) => {
    if (k === 'own') return fnShown(settings, 'people') || fnShown(settings, 'cadre');
    if (k === 'cadre') return ['med', 'pun', 'leave', 'kin'].some((t) => fnShown(settings, 'records.' + t, 'c'));
    return fnShown(settings, END_FN[k], k === 'measure' || k === 'apal' ? 'c' : 'p');
  });
}

/** The function of a row of `endsOf`; an absence of the cadre goes to the status page of its ΗΚΑΙ column. */
function endFn(state: AppState, r: EndRow): Fn {
  const ref = r.refs[0];
  if (r.kind !== 'cadre' || ref?.t !== 'cadreAbs') return END_FN[r.kind];
  const abs = (state.cadreAbs || []).find((a) => a.id === ref.id);
  return cadreAbsFn(abs ? cadreStatusOf(abs, state.settings.lists).col : '');
}

const sideOf = (w: EndWho): Side => (w.cadre ? 'c' : 'p');

/** The rows of `endsOf` of open functions, each with the people of the open side only. */
export function openEnds(state: AppState, rows: EndRow[]): EndRow[] {
  const { settings } = state;
  return rows.flatMap((r) => {
    if (!fnShown(settings, endFn(state, r))) return [];
    // a row with nobody is the end of the training of the ΕΣΣΟ
    if (!r.who.length) return sideShown(settings, 'p') ? [r] : [];
    const who = r.who.filter((w) => sideShown(settings, sideOf(w)));
    if (who.length === r.who.length) return [r];
    return who.length ? [{ ...r, who }] : [];
  });
}

/** The notes of the open sides: the people of a closed side leave a note, and a note only about them leaves the list. */
export function openNotes(settings: AppState['settings'], notes: Note[]): Note[] {
  const p = sideShown(settings, 'p');
  const c = sideShown(settings, 'c');
  if (p && c) return notes;
  return notes.flatMap((n) => {
    const l = noteLinks(n);
    if (!l.pids.length && !l.cids.length) return [n];
    const pids = p ? l.pids : [];
    const cids = c ? l.cids : [];
    return pids.length || cids.length ? [{ ...n, pid: undefined, cid: undefined, pids, cids }] : [];
  });
}

/** The long name of a status with no word about our duties while «Υπηρεσίες» is closed («Κωλυόμενος»). */
export const openLong = (settings: AppState['settings'], long: string): string =>
  fnShown(settings, 'guard') ? long : long.replace(' (υπηρεσία εκτός δικών μας)', '');

// What the closed functions («Ρυθμίσεις › Λειτουργίες») take from «Σήμερα»: records, ends, notes and words.
//
// Purpose: `openScan` / `openEnds` (only the records and ends of open functions and sides), `openNotes` (a note about a
//   closed side leaves; a note with no person stays) and `statusShown` (the words of a soldier's status may show).
// Does NOT: decide the rule (shared/lib/functions.ts does) or change data. With everything open every list is unchanged.
// Owner layer: renderer/pages/today. Why: every part of «Σήμερα» asks here, so no card decides by itself.
// Covering test: test/closed-today.test.ts.
import type { EndRow, EndWho } from '../../../../core/ends/types';
import { noteLinks } from '../../../../core/notes/notes';
import { cadreStatusOf } from '../../../../core/cadre/cadre';
import type { Note } from '../../../../core/model/records';
import type { AppState, Status } from '../../../../shared/domain';
import { cadreAbsFn, fnShown, sideShown, statusFn, type Fn, type Side } from '../../../shared/lib/functions';
import type { RecordScan } from './endRecords';

/** The words of a soldier's status show: its status page (or Εξοδούχοι) is open. */
export const statusShown = (settings: AppState['settings'], s: Pick<Status, 'type' | 'kind'>): boolean =>
  fnShown(settings, statusFn(s, settings.lists));

/** The records of «Λήγουν»: of soldiers, each by its status page; none with «Λήξεις» closed. */
export function openScan({ settings }: AppState, scan: RecordScan): RecordScan {
  const keep = (l: Status[]) =>
    fnShown(settings, 'ends', 'p') ? l.filter((s) => statusShown(settings, s)) : ([] as Status[]);
  return {
    nRec: scan.nRec,
    ending: keep(scan.ending),
    endTom: keep(scan.endTom),
    expired: keep(scan.expired),
    ...(scan.back ? { back: keep(scan.back) } : {}),
  };
}

const END_FN: Record<EndRow['kind'], Fn> = {
  leave: 'records.leave',
  med: 'records.med',
  pun: 'records.pun',
  move: 'records.kin',
  cadre: 'records.kin',
  measure: 'cadre.measures',
  esso: 'people',
  skip: 'guard.skips',
  tap: 'records.leave',
  discharge: 'people',
};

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

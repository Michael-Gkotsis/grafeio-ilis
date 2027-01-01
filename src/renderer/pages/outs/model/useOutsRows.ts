// The list of the «Εξοδούχοι» screen: filters, blocks, away people, rows and what changed.
// Purpose: `useOutsFilter` (the screen's own filter state) and `useOutsRows` (the memoised lists built from it).
// Does NOT: save anything or draw (outsActions.ts, ui/).
// Owner layer: renderer/pages/outs. Why: moved verbatim from screens/guard.ts (Phase 6); hook order is unchanged.
// Covering test: test/screens-main.test.ts, test/outs-page-view.test.ts.
import { useDeferredValue, useMemo, useState } from 'react';
import { useEssoSplit } from '../../../features/esso-split';
import { searchPeople } from '../../../entities/person';
import type { ISODate } from '../../../../shared/dates';
import { roomsOn, type AppState, type Person } from '../../../../shared/domain';
import { awayAtOut, awayNote } from '../../../../shared/outsStay';
import { outBlock } from '../../../../shared/rules';
import { fixedExitWarn } from '../../../../core/duty/fixedWeekend';
import { filterOutRows, noteChangesOf, outDiffs, roomsOf, toChanges, type AwayMap, type OutDraft } from './view';

/** Filter chip, search text (and its deferred copy), the confirm dialog flag, the picked room and the sort. */
export function useOutsFilter() {
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const dq = useDeferredValue(q);
  const [confirm, setConfirm] = useState(false);
  const [room, setRoom] = useState<number | null>(null);
  const [sort, setSort] = useState('room');
  return { filter, setFilter, q, setQ, dq, confirm, setConfirm, room, setRoom, sort, setSort };
}

/** The inputs of {@link useOutsRows}. */
export interface RowsIn {
  state: AppState;
  date: ISODate;
  people: Person[];
  saved: OutDraft;
  draft: OutDraft;
  notes: Record<number, string>;
  savedNotes: Record<number, string>;
  filter: string;
  room: number | null;
  sort: string;
  dq: string;
}

/**
 * The room list, why each person cannot go out, who is on leave, the shown rows, and the changes against the stored
 * state (choices, notes, and the `outs` command form of the choices).
 */
export function useOutsRows(a: RowsIn) {
  const { state, date, people, saved, draft, notes, savedNotes, filter, room, sort, dq } = a;
  const E = useEssoSplit(); // PD.2b: «Οργανική / ΕΣΣΟ / Όλοι» cuts only the rows DRAWN; the save, the commands and the paper use everybody
  const cut = E.cut;
  // with 0 rooms the room chips and the room buttons do not show (PR 2.29)
  const roomList = useMemo(() => (roomsOn(state.settings) ? roomsOf(people) : []), [people, state.settings]);
  const dnSet = people.some((p) => p.dn); // once anybody has the right, only those can get ΔΝ
  const reasons = useMemo(
    () => Object.fromEntries(people.map((p) => [p.id, outBlock(state, date, p.id)])) as Record<number, string | null>,
    [state, date],
  );
  // PR 2.19 (Q9): a permanent person whose post applies today: «Μόνιμος Λ/Υ: έχει θέση…» next to his name, a warning only
  const perms = useMemo(
    () => Object.fromEntries(people.map((p) => [p.id, fixedExitWarn(state, date, p.id)])) as Record<number, string | null>,
    [state.settings, state.statuses, state.guards, date, people],
  );
  // On leave or in hospital at the time of going out: the status and the sentence
  // «Κανονική άδεια ως 05/11 · γυρνά Πέμ 06/11 πρωί».
  const aways = useMemo<AwayMap>(
    () =>
      new Map(
        people.flatMap((p) => {
          const st = awayAtOut(state, date, p.id);
          return st ? [[p.id, { st, note: awayNote(state, date, p.id, st) }] as const] : [];
        }),
      ),
    [state, date, people],
  );
  const rows = useMemo(() => {
    const found = filterOutRows(searchPeople(state.people, dq, state.settings, state.ownFields), { filter, room, sort, dq, reasons, aways, draft });
    return cut ? found.filter(cut) : found;
  }, [dq, filter, reasons, aways, draft, state.people, state.ownFields, room, sort, cut]);
  const diffs = useMemo(() => outDiffs(people, saved, draft), [saved, draft, people]);
  const noteChanges = useMemo(() => noteChangesOf(notes, savedNotes), [notes, savedNotes]);
  const changes = useMemo(() => toChanges(diffs), [diffs]);
  return { E, settings: state.settings, roomList, dnSet, reasons, perms, aways, rows, diffs, noteChanges, changes };
}

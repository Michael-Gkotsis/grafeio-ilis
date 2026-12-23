// The state of the window «Δική μου γραμμή»: the draft, the live table, the trial and the save.
//
// Purpose: `useOwnRow(m, shown, id)`. After a short pause the table is asked with the draft row in it; the trial reads
//   that same answer.
// Does NOT: compute (core/tableview) or draw (ui/own/).
// Owner layer: renderer/pages/tableview.
// Why: as for an own column, the table beside the window shows the row as it is made; nothing is kept until it is saved.
// Covering test: test/tableview-own-row-screen.test.ts.
import { useEffect, useRef, useState } from 'react';
import { type OwnRow, readOwnRows, rowTrial, textsOf } from '../../../../core/tableview';
import { useStore } from '../../../shared/model';
import { newRowId, saveOwnRow } from './ownRowEdit';
import type { TrialLine } from './ownLive';
import {
  draftOfRow,
  newRowDraft,
  type RowDraft,
  rowFormula,
  rowFromDraft,
  rowNameProblem,
  rowRoomProblem,
} from './rowDraft';
import { findBy, focusSoon } from './tableFocus';
import { useRowChoices } from './useRowChoices';
import { PAUSE_MS } from './useOwnCol';
import type { Shown } from './useTable';
import type { TableviewModel } from './useTableview';

/** «γραμμή», or «στήλη» in a turned table: the words follow what the user sees. */
export const rowWord = (turned: boolean | undefined): string => (turned ? 'στήλη' : 'γραμμή');

export function useOwnRow(m: TableviewModel, shown: Shown | null, id?: string) {
  const [draft, setDraft] = useState<RowDraft>(() => {
    const saved = m.def.ownRows?.find((r) => r.id === id);
    return saved ? draftOfRow(saved) : newRowDraft(newRowId());
  });
  const [pressed, setPressed] = useState(false);
  const word = rowWord(m.def.turned);
  const row = rowFromDraft(draft, 'Νέα ' + word);
  const read = row ? readOwnRows([row]) : null;
  const broken = typeof read === 'string' ? read : '';
  const key = row && !broken ? JSON.stringify(row) : '';
  const defKey = JSON.stringify(m.def);
  useEffect(() => {
    if (!key) {
      m.setLive(null);
      return;
    }
    const made: OwnRow = JSON.parse(key);
    const wait = setTimeout(() => m.setLive({ def: saveOwnRow(m.def, made), col: made.id, extra: [] }), PAUSE_MS);
    return () => clearTimeout(wait);
  }, [key, defKey]);
  useEffect(() => () => m.setLive(null), []);
  const formula = rowFormula(draft);
  const others = (m.def.ownRows ?? []).filter((r) => r.id !== draft.id).map((r) => r.name);
  const name = rowNameProblem(draft.name, others, word);
  const room = rowRoomProblem(m.def, draft.id);
  const toRows = () => m.open({ k: 'setup', tab: 'rows' });
  return {
    word,
    draft,
    change: (next: Partial<RowDraft>) => setDraft((d) => ({ ...d, ...next })),
    set: setDraft,
    /** The rows a formula can name. */
    choices: useRowChoices(m),
    error: formula && 'error' in formula ? formula : null,
    broken,
    /** The reason under the name, after the first press of the save button. */
    nameError: pressed ? name : '',
    room,
    ready: !!row && !broken && !room,
    /** Why the save button is grey. */
    why: room || broken || (row ? '' : draft.kind === 'free' ? 'Ο τύπος δεν είναι ολόκληρος' : 'Λείπει: γραμμή'),
    trial: useTrial(shown, key),
    /** Some people count twice: a chosen row is a part of another one. */
    overlap: !!key && !!shown?.full?.answer.ownRows?.find((r) => r.id === draft.id)?.overlap,
    save: () => {
      setPressed(true);
      if (!row || broken || room || name) return;
      m.setup.change((d) => saveOwnRow(d, row));
      toRows();
      focusSoon(() => findBy('rowhead', row.id));
    },
    cancel: toRows,
  };
}

/** The trial of the draft: the last good one stays while the next is asked, and goes with a draft that is not whole. */
function useTrial(shown: Shown | null, key: string): TrialLine[] {
  const { state } = useStore();
  const last = useRef<TrialLine[]>([]);
  if (!key) last.current = [];
  const full = shown?.full;
  if (key && full?.def.ownRows?.some((r) => JSON.stringify(r) === key)) {
    const row: OwnRow = JSON.parse(key);
    const made = full.answer.ownRows?.find((r) => r.id === row.id);
    if (made) last.current = rowTrial(row, made, full.def, textsOf(state, full.def)).map((t) => ({ key: t.col, ...t }));
  }
  return last.current;
}

/** What `useOwnRow` returns. */
export type OwnRowModel = ReturnType<typeof useOwnRow>;

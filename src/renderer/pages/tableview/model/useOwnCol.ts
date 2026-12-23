// The state of the panel «Δικός μου υπολογισμός»: the draft, the live table, the trial and the save.
//
// Purpose: `useOwnCol(m, shown, at)`. After a short pause the table is asked with the draft column in it; the trial
//   reads that same answer. While it is not whole the
//   table is asked for the columns it names, so each line shows its number.
// Does NOT: compute (core/tableview) or draw (ui/own/).
// Owner layer: renderer/pages/tableview.
// Why: the table beside the window shows the column as it is made; nothing is kept until «Βάλ' το στον πίνακα».
// Covering test: test/tableview-own-screen.test.ts.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ownError, termCols, textsOf } from '../../../../core/tableview';
import { defaultEnds } from '../../../../core/tableview/ends';
import { useStore } from '../../../shared/model';
import { colOf } from './edit';
import {
  changeDraft,
  colFromDraft,
  type Draft,
  draftCols,
  draftOf,
  formulaOf,
  nameProblem,
  newDraft,
  roomProblem,
} from './ownDraft';
import { newOwnId, saveOwn } from './ownEdit';
import { firstNumbers, liveDef, partLive, type TrialLine, trialOf } from './ownLive';
import { colShown } from './shownCols';
import { focusSoon } from './tableFocus';
import type { Shown } from './useTable';
import type { TableviewModel } from './useTableview';

/** The pause after the last change before the table is asked. */
export const PAUSE_MS = 400;

/** The name the table shows while the column has none. */
const NO_NAME = 'Νέα στήλη';

export function useOwnCol(m: TableviewModel, shown: Shown | null, at: { id?: string; from?: string }) {
  const { state } = useStore();
  const [draft, setDraft] = useState<Draft>(() => {
    const saved = m.def.own?.find((c) => c.id === at.id);
    return saved ? draftOf(saved) : newDraft(newOwnId(), at.from);
  });
  const [pressed, setPressed] = useState(false);
  const texts = useMemo(() => textsOf(state, m.def), [state, m.def.row]);
  const col = colFromDraft(draft, NO_NAME);
  const broken = col ? ownError(col, texts, m.def.row, m.allOffices, m.def.count) : null;
  const key = col && !broken ? JSON.stringify(col) : '';
  const defKey = JSON.stringify(m.def);
  const named = draftCols(draft).join();
  useEffect(() => {
    const live = () => (key ? liveDef(m.def, JSON.parse(key)) : partLive(m.def, named.split(',').filter(Boolean)));
    const wait = setTimeout(() => m.setLive(live()), PAUSE_MS);
    return () => clearTimeout(wait);
  }, [key, defKey, named]);
  useEffect(() => () => m.setLive(null), []);
  const formula = formulaOf(draft);
  const names = [...new Set([...m.def.cols, ...(m.def.own ?? []).map((c) => c.id)])]
    .filter((id) => id !== draft.id)
    .flatMap((id) => colOf(state, m.def, id)?.name ?? []);
  const name = nameProblem(draft.name, names);
  const room = roomProblem(m.def, draft.id);
  const toCols = () => m.open({ k: 'setup', tab: 'cols' });
  return {
    draft,
    change: (next: Partial<Draft>) => setDraft((d) => changeDraft(d, next)),
    set: setDraft,
    /** The columns a formula can name here. */
    terms: termCols(texts, m.def.row, m.allOffices, m.def.count).filter((c) => colShown(state.settings, c)),
    texts,
    error: formula && 'error' in formula ? formula : null,
    broken,
    /** The reason under the name, after the first press of the save button. */
    nameError: pressed ? name : '',
    room,
    ready: !!col && !broken && !room,
    /** Why «Βάλ' το στον πίνακα» is grey. */
    why: room || broken || (col ? '' : draft.mode === 'keys' ? 'Ο τύπος δεν είναι ολόκληρος' : 'Λείπει: στήλη'),
    hasTotal: defaultEnds(m.def).includes('total'),
    trial: useTrial(shown, key, texts),
    /** The number of each column in the first row of the table, with the name of that row. */
    first: firstNumbers(shown?.full, texts),
    save: () => {
      setPressed(true);
      if (!col || broken || room || name) return;
      m.setup.change((d) => saveOwn(d, col));
      toCols();
      focusSoon(() => document.querySelector<HTMLElement>(`[data-own="${col.id}"] input`));
    },
    cancel: toCols,
  };
}

/** The trial of the draft: the last good one stays while the next is asked, and goes with a draft that is not whole. */
function useTrial(shown: Shown | null, key: string, texts: ReturnType<typeof textsOf>): TrialLine[] {
  const last = useRef<TrialLine[]>([]);
  if (!key) last.current = [];
  const full = shown?.full;
  if (key && full) {
    const col = JSON.parse(key);
    // why: the answer must be of this very column, not of the draft of a moment ago
    if (full.def.own?.some((c) => JSON.stringify(c) === key)) last.current = trialOf(full.def, full.answer, col, texts);
  }
  return last.current;
}

/** What `useOwnCol` returns. */
export type OwnColModel = ReturnType<typeof useOwnCol>;

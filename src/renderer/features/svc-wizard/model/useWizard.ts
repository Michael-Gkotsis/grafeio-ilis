// The state of the wizard «Οδηγός υπηρεσιών»: stage, choice of the set, the services made so far, and the end.
//
// Purpose: `useWizard` keeps the draft (`model/draft.ts`) and runs ONE command `addServices` at «Τέλος: αποθήκευση».
// Does NOT: save before the end (a closed wizard leaves no trace), put the set in force or open the map (the page of the
//   check does, after the save).
// Owner layer: renderer/features/svc-wizard. Why: PB.3a. The editors of the services report here; one list, one command.
// Covering test: test/pb3-svc-wizard-ui.test.ts.
import { useCallback, useRef, useState } from 'react';
import { useStore } from '../../../shared/model';
import {
  STAGES,
  finishCommand,
  finishProblem,
  firstChoice,
  ownExcel,
  formOf,
  setLabel,
  setProblem,
  totalsOf,
  type EditorReport,
  type Entry,
  type SetChoice,
  type Totals,
} from './draft';

/** What the done screen needs. */
export interface Saved {
  totals: Totals;
  /** The form whose map to open (`froura` / `frouraSpen`), or `null` when the set writes the app's own form. */
  mapOf: 'froura' | 'frouraSpen' | null;
  label: string;
}

/** The model the stages draw. */
export type WizardModel = ReturnType<typeof useWizard>;

/** The wizard. */
export function useWizard() {
  const { state, run } = useStore();
  const st = state.settings;
  const [stage, setStage] = useState(0);
  const [top, setTop] = useState(0);
  const [choice, setChoiceState] = useState<SetChoice>(() => firstChoice(st));
  const [entries, setEntries] = useState<Entry[]>([{ id: 1, report: null, start: undefined }]);
  const [open, setOpen] = useState(1);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<Saved | null>(null);
  const seq = useRef(1);
  const setChoice = (patch: Partial<SetChoice>) => setChoiceState((c) => ({ ...c, ...patch }));
  const go = (i: number) => {
    setStage(i);
    setTop((t) => Math.max(t, i));
  };
  const report = useCallback((id: number, r: EditorReport) => {
    setEntries((list) => list.map((e) => (e.id === id ? { ...e, report: r } : e)));
  }, []);
  const add = (start?: unknown) => {
    const id = ++seq.current;
    setEntries((list) => [...list, { id, report: null, start }]);
    setOpen(id);
  };
  const toCheck = () => {
    setEntries((list) => {
      const kept = list.filter((e) => !!e.report?.name);
      return kept.length ? kept : list;
    });
    go(2);
  };
  const problem = stage === 0 ? setProblem(st, choice) : finishProblem(st, choice, entries);
  const finish = async () => {
    if (busy || finishProblem(st, choice, entries)) return;
    setBusy(true);
    const label = setLabel(st, choice);
    const ns = await run(finishCommand(choice, entries), false);
    setBusy(false);
    if (ns) setSaved({ totals: totalsOf(entries), mapOf: ownExcel(st, choice) ? formOf(st, choice) : null, label });
  };
  return {
    st,
    stage,
    top,
    stageKey: STAGES[stage][0],
    choice,
    setChoice,
    entries,
    open,
    setOpen,
    report,
    add,
    go,
    toCheck,
    problem,
    finish,
    busy,
    saved,
  };
}

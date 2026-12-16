// The state of the wizard «Νέα ΗΚΑΙ» (PC.6d2): the draft, the step, the table of the day, and the save.
//
// Purpose: `useNewHk(onClose)` gives the draft with its changes, `grid` (the table of today from `hkTableGrid`, the picture at the
//   right), the step and its problem, `toExcel` («Από το Excel της μονάδας» = the «Οδηγός ΗΚΑΙ») and `save` (`saveNewHk`, then
//   the new form opens on «Έντυπα» and the window closes; an error keeps the window open).
// Does NOT: draw (ui/newhk/) or hold the rules of the draft (newHk.ts).
// Owner layer: renderer/pages/hkai (model). Why: PC.6d2; the window stays small and the rules are pure.
// Covering test: test/pc6d2-new-hk-ui.test.ts.
import { useMemo, useState } from 'react';
import { hkTableGrid } from '../../../../core/hkai/hkTable';
import { editForm } from '../../../../shared/repPage';
import { HK } from '../../../../shared/unit';
import { useNav, useStore } from '../../../shared/model';
import type { HkTableDef } from '../../../../core/hkai/hkTableDef';
import {
  draftOfForm,
  editTarget,
  finalDef,
  firstProblem,
  newDraft,
  NEW_LAST,
  stepProblem,
  type NewHkDraft,
  type NewStart,
} from './newHk';
import { saveNewHk } from './newHkSave';

/** What `useNewHk()` gives. */
export type NewHk = ReturnType<typeof useNewHk>;

/** The wizard state; `onClose` clears the route param; `edit` = the id of the form to change (edit mode; missing = a new paper). */
export function useNewHk(onClose: () => void, edit?: string) {
  const { state, run, today } = useStore();
  const nav = useNav();
  const [draft, setDraft] = useState<NewHkDraft>(() => {
    const t = edit ? editTarget(state, edit) : null;
    return (t && draftOfForm(t.form, t.tpl, state.settings.hkaiOwn === t.form.id)) || newDraft(state, 'zero', HK());
  });
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const grid = useMemo(() => hkTableGrid(state, finalDef(draft), today), [state, draft, today]);
  const toExcel = () => nav.set({ hknew: undefined, hkwiz: '1' });
  const start = (s: NewStart) => {
    if (s === 'excel') return toExcel();
    setDraft((d) => newDraft(state, s, d.word, d));
  };
  const save = async () => {
    setBusy(true);
    setError('');
    const r = await saveNewHk({ state, run, build: window.api.repBuild }, draft, today, edit);
    setBusy(false);
    if (!r.ok) return setError(r.error);
    onClose();
    nav.go('reports', { ...editForm(r.id), repTab: 'ready' });
  };
  return {
    draft,
    setDraft,
    edit: (f: (def: HkTableDef) => HkTableDef) => setDraft((d) => ({ ...d, def: f(d.def) })),
    step,
    go: (i: number) => setStep(Math.max(0, Math.min(NEW_LAST, i))),
    problem: stepProblem(draft, step),
    all: firstProblem(draft),
    grid,
    day: today,
    start,
    busy,
    error,
    save,
    editing: !!edit,
    close: onClose,
  };
}

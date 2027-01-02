// The state of the drawing mode of «Στρατόπεδο»: the draft, what is selected, and saving it.
//
// Purpose: `useCampDraw` holds the draft of one plan and asks before it is lost.
// Does NOT: draw (ui/CampDraw.tsx).
// Owner layer: renderer/widgets/camp. Why: one «Αποθήκευση» = one `campSave` of all the plans.
// Covering test: test/camp-screen.test.ts.
import { useEffect, useState } from 'react';
import { campChoices, type CampChoice } from '../../../../core/camp/links';
import type { CampPlan } from '../../../../core/camp/types';
import { useNav, useStore } from '../../../shared/model';
import { requestLeave, usePending } from '../../../shared/lib/pending';
import { useToast } from '../../../shared/ui';
import { usePlanDraft } from '../../../shared/ui/plan';
import { addPlace, makeCampItem, newCampPlan } from './draw';

const newId = (): string => crypto.randomUUID();
const make = makeCampItem(newId);

const LEAVE = {
  title: 'Δεν αποθηκεύτηκε το σχέδιο',
  text: 'Οι αλλαγές στο σχέδιο δεν έχουν αποθηκευτεί.',
  save: 'Αποθήκευση',
  discard: 'Χωρίς αποθήκευση',
  stay: 'Μένω εδώ',
};

// `campPlace` = «svc:<id>» or «cadre:<id>»
const choiceOf = (key: string, choices: readonly CampChoice[]) => choices.find((c) => `${c.t}:${c.id}` === key);

/** The drawing mode of one plan. `planId` = the plan, or anything else for a new one. */
export function useCampDraw(plans: CampPlan[], planId: string, save: (plans: CampPlan[]) => Promise<boolean>) {
  const { state } = useStore();
  const nav = useNav();
  const toast = useToast();
  const [start] = useState(() => plans.find((p) => p.id === planId) ?? newCampPlan(plans, newId));
  const draft = usePlanDraft(start);
  const plan = draft.plan as CampPlan;
  const [selected, setSelected] = useState<string | null>(null);
  const stored = plans.some((p) => p.id === plan.id);
  const problem = plan.name.trim() ? '' : 'Λείπει: το όνομα του σχεδίου';
  // «Βάλ' το» of the day view: the new place goes in once, as a change that can be undone
  useEffect(() => {
    const key = nav.params.campPlace;
    if (!key) return;
    nav.set({ campPlace: undefined });
    const choice = choiceOf(key, campChoices(state.settings));
    if (!choice) return;
    const put = addPlace(plan, choice, make);
    if (!put) return toast({ tone: 'bad', text: 'Δεν χωράει άλλη θέση στο σχέδιο.' });
    draft.set(put.plan);
    setSelected(put.id);
  }, [nav.params.campPlace]); // eslint-disable-line react-hooks/exhaustive-deps
  const doSave = async (): Promise<boolean> => {
    if (problem) {
      toast({ tone: 'bad', text: problem });
      return false;
    }
    const named = { ...plan, name: plan.name.trim() };
    const next = stored ? plans.map((p) => (p.id === plan.id ? named : p)) : [...plans, named];
    if (!(await save(next))) return false;
    draft.reset(plan);
    return true;
  };
  usePending(draft.dirty, {
    label: 'Σχέδιο στρατοπέδου',
    words: LEAVE,
    save: doSave,
    discard: () => draft.reset(),
    bar: false,
  });
  const close = () => nav.set({ campDraw: undefined });
  return {
    plan,
    selected,
    setSelected,
    make,
    problem,
    canUndo: draft.canUndo,
    undo: draft.undo,
    change: (next: CampPlan) => draft.set(next),
    rename: (name: string) => draft.set({ ...plan, name }),
    /** Nothing to save: a stored plan with no change. */
    idle: stored && !draft.dirty,
    saveAndClose: async () => {
      if (await doSave()) nav.set({ campDraw: undefined, campPlan: plan.id });
    },
    cancel: () => requestLeave(close),
  };
}

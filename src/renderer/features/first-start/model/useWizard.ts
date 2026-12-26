// State of the wizard «Πρώτο άνοιγμα»: the step, the draft, «Επόμενο» / «Πίσω» and «Τέλος».
//
// Purpose: `useWizard`, the hooks of `FirstStartDialog`.
// Does NOT: draw anything (ui/) or hold the rules (model/draft.ts, plan.ts). Nothing is written before «Τέλος».
// Owner layer: renderer/features/first-start. Why: PB.1a. «Τέλος» runs ONE command (`firstSetup`, one undo), then writes
//   the office level through `orgSet({ tier })` (the same call the card «Επίπεδο γραφείου» uses) only when it changed.
// Covering test: test/pb1-first-start.test.ts, test/pb1-first-start-ui.test.ts.
import { useState } from 'react';
import { useOrg, useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import { draftOf, stepProblem, stepsOf, withKind, type FirstDraft } from './draft';
import { syncHead } from './headDraft';
import { setupCommand, tierChange } from './plan';
import { setHasRooms } from './rooms';
import type { UnitKind } from '../../../../core/model/unit';

/** What the dialog reads and calls. */
export function useWizard() {
  const { state, run, today, undoMark } = useStore();
  const { org, setOrg } = useOrg();
  const toast = useToast();
  const [step, setStep] = useState(0);
  const [d, setD] = useState<FirstDraft>(() => draftOf(state.settings, org?.self.level ?? 'company', org?.self.tier));
  const [done, setDone] = useState(false);
  const steps = stepsOf(d);
  const lastStep = steps.length - 1;
  const id = steps[step].id;
  const problem = stepProblem(id, d, org);
  // a change of the unit lines (step 3 kind, step 4) also moves the header the user did not touch yet (step 5)
  const update = (f: (x: FirstDraft) => FirstDraft) => setD((x) => syncHead(x, f(x)));
  const set = (patch: Partial<FirstDraft>) => update((x) => ({ ...x, ...patch }));
  const finish = async () => {
    const ok = await run(setupCommand(d, today), false);
    const tier = ok ? tierChange(d, org) : null;
    if (tier) {
      const r = await window.api.orgSet({ tier });
      if (r.ok) setOrg(r.org);
      else toast({ tone: 'bad', text: r.error });
    }
    if (!ok) return;
    toast({ text: 'Η εφαρμογή στήθηκε', actions: [undoMark()] });
    setDone(true);
  };
  return {
    step,
    steps,
    id,
    d,
    set,
    setD: update,
    problem,
    done,
    org,
    setOrg,
    last: step === lastStep,
    goTo: (i: number) => setStep(Math.max(0, Math.min(lastStep, i))),
    next: () => !problem && setStep((i) => Math.min(lastStep, i + 1)),
    back: () => setStep((i) => Math.max(0, i - 1)),
    setKind: (k: UnitKind) => update((x) => ({ ...(x.kind === k ? x : withKind(x, k)), kindPicked: true })),
    setRooms: (on: boolean) => update((x) => setHasRooms(x, on)),
    skipHeads: () => {
      set({ heads: 'today' });
      setStep((i) => i + 1);
    },
    skipRooms: () => {
      update((x) => setHasRooms(x, false));
      setStep((i) => i + 1);
    },
    finish,
  };
}

/** What `useWizard` returns. */
export type WizardModel = ReturnType<typeof useWizard>;

// The state of the drawing mode of the weapons room: the draft, what is selected, saving and deleting.
//
// Purpose: `useDraw` holds the draft of one room and asks before it is lost.
// Does NOT: draw (ui/plan/DrawView.tsx) or change any weapon.
// Owner layer: renderer/pages/weapons. Why: one «Αποθήκευση» = one `saveWeaponPlan`, so one undo.
// Covering test: test/weapon-plan-screen.test.ts.
import { useState } from 'react';
import { starterPlan } from '../../../../../core/armory/starter';
import type { RackItem, WeaponPlan } from '../../../../../core/model/weaponPlan';
import type { Plan } from '../../../../../core/plan/types';
import { useNav, useStore } from '../../../../shared/model';
import { requestLeave, usePending } from '../../../../shared/lib/pending';
import { usePlanDraft } from '../../../../shared/ui/plan';
import { emptyPlan, makeItem, newlyOff, newName, withLetters } from './draw';
import { usePlanWeapons } from './useArmory';
import type { WeaponsApi } from '../useWeapons';

const newId = (): string => crypto.randomUUID();
const make = makeItem(newId);
const NO_PLANS: WeaponPlan[] = [];

const LEAVE = {
  title: 'Δεν αποθηκεύτηκε η κάτοψη',
  text: 'Οι αλλαγές στο σχέδιο δεν έχουν αποθηκευτεί.',
  save: 'Αποθήκευση',
  discard: 'Χωρίς αποθήκευση',
  stay: 'Μένω εδώ',
};

/** The drawing mode: `what` = the id of a room, 'new', or 'start' (a room from the racks the weapons have). */
export function useDraw(s: WeaponsApi, what: string) {
  const { state, run } = useStore();
  const nav = useNav();
  const plans = state.weaponPlans ?? NO_PLANS;
  const weapons = usePlanWeapons(s.state, s.info, s.date, s.hm);
  const [start] = useState<WeaponPlan>(() => {
    const found = plans.find((p) => p.id === what);
    if (found) return found;
    if (what !== 'start') return emptyPlan(plans, newId);
    const made = starterPlan(weapons, newId);
    return { ...made, name: newName(plans) };
  });
  const draft = usePlanDraft<RackItem>(start);
  const plan = draft.plan as WeaponPlan;
  const isStored = plans.some((p) => p.id === plan.id);
  const [selected, setSelected] = useState<string | null>(null);
  // a room made from the racks is not saved yet, so leaving it asks too
  const [gone, setGone] = useState(false);
  const dirty = !gone && (draft.dirty || (what === 'start' && !isStored));
  const save = async (): Promise<boolean> => {
    if (!(await run({ t: 'saveWeaponPlan', plan }))) return false;
    draft.reset(plan);
    setGone(true);
    return true;
  };
  usePending(dirty, { label: 'Κάτοψη', words: LEAVE, save, discard: () => setGone(true), bar: false });
  const close = () => nav.set({ wpdraw: undefined });
  const shut = () => nav.set({ wpdraw: undefined, wplan: plan.id, wview: 'plan' });
  return {
    plan,
    weapons,
    isStored,
    canUndo: draft.canUndo,
    undo: draft.undo,
    selected,
    setSelected,
    make,
    /** Nothing to save: a stored drawing with no change. */
    idle: !draft.dirty && isStored,
    /** Weapons that lose their place on a plan with this save. */
    losing: () => newlyOff(plans, plan, weapons),
    change: (next: Plan<RackItem>) => {
      const used = plans.flatMap((p) => (p.id === plan.id ? [] : p.items.flatMap((i) => (i.rack ? [i.rack] : []))));
      draft.set(withLetters(next as WeaponPlan, used));
    },
    rename: (name: string) => draft.set({ ...plan, name }),
    saveAndClose: async () => {
      if (await save()) shut();
    },
    remove: async () => {
      if (!(await run({ t: 'deleteWeaponPlan', id: plan.id }))) return;
      setGone(true);
      nav.set({ wpdraw: undefined, wplan: undefined });
    },
    newRoom: () => requestLeave(() => nav.set({ wpdraw: 'new' })),
    cancel: () => requestLeave(close),
  };
}

/** What `useDraw` returns. */
export type Draw = ReturnType<typeof useDraw>;

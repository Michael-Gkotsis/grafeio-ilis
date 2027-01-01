// A press on a place of a rack.
//
// Purpose: `usePlanPick` ticks and unticks the holder (Shift = all between), or keeps the place for which the panel
//   says why it cannot be ticked.
// Does NOT: write anything; the ticked set is the one of the list (`sel`), so the bar and the keys 1-9 work as there.
// Owner layer: renderer/pages/weapons. Covering test: test/weapon-plan-screen.test.ts.
import { useRef, useState } from 'react';
import type { RackView, WeaponSlot } from '../../../../../core/armory/places';
import { idRange } from '../../../../../core/weapons/weaponPick';
import type { WeaponsApi } from '../useWeapons';
import { tickable } from './marks';

/** Ticking on the plan. `note` = the place the panel speaks about. */
export function usePlanPick(s: WeaponsApi) {
  const { sel, setSel, pm, info } = s;
  const [note, setNote] = useState<WeaponSlot | null>(null);
  const anchor = useRef<number | null>(null);
  const press = (slot: WeaponSlot, view: RackView, shift: boolean) => {
    const pid = tickable(slot, pm, info);
    if (pid === null) {
      setNote(slot);
      return;
    }
    setNote(null);
    const a = anchor.current;
    anchor.current = pid;
    const order = view.sides.flat().flatMap((x) => tickable(x, pm, info) ?? []);
    const range = shift && a !== null ? idRange(order, a, pid) : [];
    const ids = range.length ? range : [pid];
    const on = !sel.has(pid);
    setSel((old) => (on ? new Set([...old, ...ids]) : new Set([...old].filter((x) => !ids.includes(x)))));
  };
  /** True when the place is ticked. */
  const picked = (slot: WeaponSlot) => {
    const pid = tickable(slot, pm, info);
    return pid !== null && sel.has(pid);
  };
  return { press, picked, note, setNote };
}

/** What `usePlanPick` returns. */
export type PlanPick = ReturnType<typeof usePlanPick>;

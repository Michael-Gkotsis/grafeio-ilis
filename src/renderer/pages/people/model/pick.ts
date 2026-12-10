// «Επιλογή» of the Στρατιώτες list (PR 2.1): who a group button ticks, and the words of the bar.
//
// Purpose: `roomPids`, `essoPids` (the soldiers in strength of one room / one ΕΣΣΟ), `pickSay` (the sentence of the bar) and
//   `usePick` (the ticks).
// Does NOT: run «Εκτός δύναμης…» (features/leave-strength) or draw the bar (ui/PickBar.tsx).
// Owner layer: renderer/pages/people. Why: 120 transfers need «Όλος ο θάλαμος» and «Όλη η ΕΣΣΟ», not 120 clicks.
// Covering test: test/pr21-leave-view.test.ts.
import { useCallback, useState } from 'react';
import { useReadOnly } from '../../../shared/model';
import { essoKeyOf } from '../../../../core/people/unitMode';
import type { Person } from '../../../../core/model/person';

/** The soldiers in strength of room `room`. */
export const roomPids = (people: readonly Person[], room: number): number[] =>
  people.filter((p) => p.active && p.room === room).map((p) => p.id);

/** The soldiers in strength of the ΕΣΣΟ written `txt` («2026 Γ΄»). */
export const essoPids = (people: readonly Person[], txt: string): number[] =>
  people.filter((p) => p.active && essoKeyOf(p) === txt).map((p) => p.id);

/** «24 τικαρισμένοι» / «Κανείς τικαρισμένος» / «1 τικαρισμένος». */
export const pickSay = (n: number): string =>
  n === 0 ? 'Κανείς τικαρισμένος' : n === 1 ? '1 τικαρισμένος' : n + ' τικαρισμένοι';

/** The ticks of the list: the mode, the ticked ids and the actions on them (`toggle` is stable, the rows are `memo`). */
export function usePick() {
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<ReadonlySet<number>>(new Set());
  const toggle = useCallback(
    (id: number) =>
      setPicked((s) => {
        const n = new Set(s);
        if (n.has(id)) n.delete(id);
        else n.add(id);
        return n;
      }),
    [],
  );
  const add = useCallback((ids: readonly number[]) => setPicked((s) => new Set([...s, ...ids])), []);
  const stop = useCallback(() => {
    setPicking(false);
    setPicked(new Set());
  }, []);
  // a read-only office ticks nobody (the bar only writes), also when the mode was on before the office changed
  const ro = useReadOnly();
  return { picking: picking && !ro, setPicking, picked, toggle, add, stop, clear: () => setPicked(new Set()) };
}

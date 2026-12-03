// The switch of «Ανταλλαγή υπηρεσιών» (main #436, Michael 1/12, 7b): `open` the dialog, `node` to put in the screen.
// Purpose: `useSwapDuties` gives `open(a, other?, unlocked?)` and `node` (the dialog and the «Μετρά για 1» question).
//   Without `other` (the Θέσεις) the user picks the day and the soldier; with it (the «Ημερολόγιο μήνα») both cells are known.
// Does NOT: decide what changes (core/duty/swapDuties.ts) or draw the plan (ui/SwapDialog.tsx).
// Owner layer: renderer/widgets/swap-duties (a widget, because it uses features/duty-once and entities/person).
// Why: the command `swapDuties` is one undo; after it, whoever has 2 duties on a day is asked «Μετρά για 1 ή 2».
// Covering test: test/swap-duties-7b.test.ts.
import { useCallback, useState } from 'react';
import { onceKeyOfCadre, onceKeyOfPid } from '../../../../core/duty/dutyOnce';
import { swapPlan, type SwapCell } from '../../../../core/duty/swapDuties';
import type { ISODate } from '../../../../core/lib/dates';
import { rkShort } from '../../../entities/person';
import { useDutyOnce } from '../../../features/duty-once';
import { useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import { SwapDialog } from '../ui/SwapDialog';

/** What `useSwapDuties` returns. */
export interface SwapDuties {
  /** Opens the dialog for cell `a`; `other` = the second cell; `unlocked` = the past day is already unlocked (Θέσεις). */
  open: (a: SwapCell, other?: SwapCell, unlocked?: boolean) => void;
  /** The open dialog and the «Μετρά για 1» question; always put it in the screen. */
  node: JSX.Element;
}

/** The «Ανταλλαγή υπηρεσιών» of a screen. */
export function useSwapDuties(): SwapDuties {
  const { state, today, run, undoMark } = useStore();
  const toast = useToast();
  const once = useDutyOnce();
  const [ask, setAsk] = useState<{ a: SwapCell; b: SwapCell | null; pick: boolean; unlocked: boolean } | null>(null);
  const open = useCallback((a: SwapCell, other?: SwapCell, unlocked?: boolean) => {
    setAsk({ a, b: other || null, pick: !other, unlocked: !!unlocked });
  }, []);
  const close = () => setAsk(null);
  const go = async (b: SwapCell, why: string, unlock: boolean) => {
    if (!ask) return;
    const plan = swapPlan(state, ask.a, b, today);
    const ns = await run(
      { t: 'swapDuties', a: ask.a, b, ...(why ? { force: why } : {}), ...(unlock ? { unlock: true } : {}) },
      false,
    );
    if (!ns) return;
    close();
    const people = new Map(state.people.map((p) => [p.id, p]));
    const names = plan.moves.map((m) => {
      const p = people.get(m.pid);
      return p ? rkShort(p) : '?';
    });
    toast({ text: 'Ανταλλαγή υπηρεσιών: ' + names.join(' ↔ '), actions: [undoMark()] });
    const dates = plan.moves.flatMap((m) => [m.from?.date, m.to?.date]).filter((d): d is ISODate => !!d);
    const whos = plan.moves.map((m) => {
      const cid = people.get(m.pid)?.cid;
      return cid ? onceKeyOfCadre(cid) : onceKeyOfPid(m.pid);
    });
    once.ask(state, ns, [...new Set(dates)], whos);
  };
  const node = (
    <>
      {ask && (
        <SwapDialog a={ask.a} first={ask.b} pick={ask.pick} unlocked={ask.unlocked} onClose={close} onSwap={go} />
      )}
      {once.dialog}
    </>
  );
  return { open, node };
}

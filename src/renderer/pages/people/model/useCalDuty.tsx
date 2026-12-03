// «Υπηρεσία…» from the «Ημερολόγιο μήνα» (main #438, Michael 1/12): the same command and the same checks as the Θέσεις
// (`assign`): history, undo, «Ίδια άτομα για X μέρες», «Μετρά για 1», the lock of a past day.
// Purpose: `useCalDuty`: the dialogs (a seat on one day, the same seat on many days, another person in the seat, the
//   «Ίδια άτομα» question, «Βγάλ' τον» on a past day), `op` (what a menu item opens) and `node` (all of them).
// Does NOT: check a seat (core/cadre/calDuty.ts) or draw a dialog (ui/CalSeatDialog.tsx, CalDaysDialog.tsx,
//   CalReplDialog.tsx, CalDutyAsks.tsx).
// Owner layer: renderer/pages/people. Why: the menu of a duty cell writes with the commands `assign` / `assignDays`.
// Covering test: test/monthcal-assign.test.ts.
import { useState } from 'react';
import { calSeats } from '../../../../core/cadre/monthCal';
import { postBy } from '../../../../core/duty/posts';
import { stayPos } from '../../../../core/duty/stay';
import type { SwapCell } from '../../../../core/duty/swapDuties';
import type { ISODate } from '../../../../core/lib/dates';
import { spanDays } from './calDutyView';
import { useStore } from '../../../shared/model';
import { CalDutyAsks } from '../ui/CalDutyAsks';
import { CalDaysDialog } from '../ui/CalDaysDialog';
import { CalReplDialog } from '../ui/CalReplDialog';
import { CalSeatDialog } from '../ui/CalSeatDialog';
import { useCalDutyRun, type CalArgs } from './useCalDutyRun';
import type { CalPick } from './useMonthCal';

/** The menu items of a duty that this hook opens. */
export const DUTY_OPS = new Set(['duty', 'move', 'repl', 'swap', 'rem']);

/** What {@link useCalDuty} returns. */
export interface CalDuty {
  /** A duty menu item (`DUTY_OPS`) on the span; `swap` opens the «Ανταλλαγή υπηρεσιών» dialog. */
  op: (op: string, pk: CalPick, swap: (a: SwapCell) => void) => void;
  node: JSX.Element;
}

/** The dialogs of «Υπηρεσία…». */
export function useCalDuty(): CalDuty {
  const { state, today } = useStore();
  const R = useCalDutyRun();
  const [seat, setSeat] = useState<{ pid: number; date: ISODate; move?: string } | null>(null);
  const [days, setDays] = useState<{ pid: number; dates: ISODate[] } | null>(null);
  const [repl, setRepl] = useState<{ date: ISODate; k: string } | null>(null);
  const [stay, setStay] = useState<(CalArgs & { left: number }) | null>(null);
  const [del, setDel] = useState<{ pid: number; date: ISODate; k: string } | null>(null);
  // one duty: as the assign of the Θέσεις (asks «Ίδια άτομα» when needed)
  const assign = (a: CalArgs) => {
    const x = postBy(state, a.k);
    const ps = a.toEnd === undefined && x?.stay ? stayPos(x.stay, a.date) : null;
    if (ps && ps.n < ps.days && state.guards[a.date]?.[a.k] !== a.pid) setStay({ ...a, left: ps.days - ps.n });
    else R.assign(a);
  };
  const op = (o: string, pk: CalPick, swap: (a: SwapCell) => void) => {
    const pid = pk.p.id;
    const k = pk.from === pk.to ? calSeats(state, pid, pk.from, pk.from)[0]?.k : undefined;
    if (o === 'duty') pk.from === pk.to ? setSeat({ pid, date: pk.from }) : setDays({ pid, dates: spanDays(pk) });
    else if (k && o === 'move') setSeat({ pid, date: pk.from, move: k });
    else if (k && o === 'repl') setRepl({ date: pk.from, k });
    else if (k && o === 'swap') swap({ pid, date: pk.from, k });
    else if (k && o === 'rem') {
      if (pk.from < today) setDel({ pid, date: pk.from, k });
      else R.remove(pid, pk.from, k);
    }
  };
  const node = (
    <>
      {seat && (
        <CalSeatDialog
          ask={seat}
          onClose={() => setSeat(null)}
          onGo={(a) => {
            setSeat(null);
            assign(a);
          }}
        />
      )}
      {days && (
        <CalDaysDialog
          ask={days}
          onClose={() => setDays(null)}
          onGo={(pid, k, ds, r) => {
            setDays(null);
            R.assignDays(pid, k, ds, r);
          }}
        />
      )}
      {repl && (
        <CalReplDialog
          ask={repl}
          onClose={() => setRepl(null)}
          onGo={(a) => {
            setRepl(null);
            assign(a);
          }}
        />
      )}
      <CalDutyAsks
        stay={stay}
        onStay={(toEnd) => {
          setStay(null);
          if (stay) assign({ ...stay, toEnd });
        }}
        del={del}
        onDel={() => {
          setDel(null);
          if (del) R.remove(del.pid, del.date, del.k);
        }}
        onClose={() => {
          setStay(null);
          setDel(null);
        }}
      />
      {R.onceDialog}
    </>
  );
  return { op, node };
}

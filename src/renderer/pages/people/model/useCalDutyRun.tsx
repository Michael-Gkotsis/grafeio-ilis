// The writes of «Υπηρεσία…» in the «Ημερολόγιο μήνα» (main #438, Michael 1/12): `assign`, `assignDays` and «Βγάλ' τον».
// Purpose: `useCalDutyRun`: runs the command, asks «Μετρά για 1» after it, and shows the toast with «Αναίρεση» (and
//   «Βάλε τον επόμενο» after «Βγάλ' τον»).
// Does NOT: ask anything before the write (model/useCalDuty.tsx and the dialogs do).
// Owner layer: renderer/pages/people. Why: the same commands as the Θέσεις, so the history and the undo are the same.
// Covering test: test/monthcal-assign.test.ts.
import { postBy } from '../../../../core/duty/posts';
import { onceKeyOfPid } from '../../../../core/duty/dutyOnce';
import { postTxt } from '../../../../core/model/blocks';
import { dm, type ISODate } from '../../../../core/lib/dates';
import { nextFor } from '../../../../shared/rules';
import { useDutyOnce } from '../../../features/duty-once';
import { useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import { dayTxt, nameOf } from './calDutyView';

/** One duty: the day, the seat, the soldier, the reason, the seat he leaves (`move`) and «Ίδια άτομα» `toEnd`. */
export interface CalArgs {
  date: ISODate;
  k: string;
  pid: number;
  reason?: string;
  move?: string;
  toEnd?: boolean;
}

/** The three writes and the «Μετρά για 1» question they may open. */
export function useCalDutyRun() {
  const { state, run, undoMark } = useStore();
  const toast = useToast();
  const once = useDutyOnce();
  const names = (id: number) => nameOf(state, id);
  const assign = async (a: CalArgs) => {
    const x = postBy(state, a.k)!;
    const was = state.guards[a.date]?.[a.k];
    const cmd = { t: 'assign' as const, date: a.date, k: a.k, pid: a.pid, force: a.reason, move: a.move };
    const ns = await run({ ...cmd, ...(a.toEnd ? { toEnd: true } : {}) }, false);
    if (!ns) return;
    once.ask(state, ns, [a.date], [onceKeyOfPid(a.pid)]);
    const instead = was && was !== a.pid ? ' αντί για ' + names(was) : '';
    toast({ text: names(a.pid) + instead + ' σε ' + postTxt(x) + ' · ' + dayTxt(a.date), actions: [undoMark()] });
  };
  const assignDays = async (pid: number, k: string, dates: ISODate[], reason: string) => {
    const ns = await run({ t: 'assignDays', pid, k, dates, ...(reason ? { force: reason } : {}) }, false);
    if (!ns) return;
    once.ask(state, ns, dates, [onceKeyOfPid(pid)]);
    const n = dates.length + (dates.length === 1 ? ' μέρα' : ' μέρες');
    toast({ text: names(pid) + ' σε ' + postTxt(postBy(state, k)!) + ': ' + n, actions: [undoMark()] });
  };
  // «Βγάλ' τον από την υπηρεσία»: the seat stays empty and the next one of the fairness order is offered
  const remove = async (pid: number, date: ISODate, k: string) => {
    const ns = await run({ t: 'assign', date, k, pid: null }, false);
    if (!ns) return;
    const x = postBy(state, k)!;
    const next = async () => {
      const q = nextFor(ns, date, k, [pid]);
      if (!q) return toast({ text: 'Δεν υπάρχει άλλος που να επιτρέπεται σε αυτή τη θέση' });
      const r = await run({ t: 'assign', date, k, pid: q }, false);
      if (!r) return;
      once.ask(ns, r, [date], [onceKeyOfPid(q)]);
      toast({ text: names(q) + ' σε ' + postTxt(x) + ' ' + dm(date), actions: [undoMark()] });
    };
    toast({
      text: names(pid) + ' βγήκε από ' + postTxt(x) + ' ' + dm(date) + ' (η θέση μένει κενή)',
      actions: [{ label: 'Βάλε τον επόμενο', fn: next }, undoMark()],
    });
  };
  return { assign, assignDays, remove, onceDialog: once.dialog };
}

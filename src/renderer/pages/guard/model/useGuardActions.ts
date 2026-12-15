// What the clerk does to the seats: place, swap, «Επόμενος», refuse by rule, fill and clear.
// Purpose: `useGuardActions`, the four memoised callbacks of the screen (`assign`, `blocked`, `swap`, `next`) and the
//   plain `autofill`, in the order the screen always declared them. `assign` asks first inside a «Ίδια άτομα» period
//   (main #435).
// Does NOT: hold state (model/useGuardState.ts) or draw (ui/). Every command and its arguments are the old ones.
// Owner layer: renderer/pages/guard. Why: moved verbatim from screens/guard.ts (Phase 6); the dependency lists are
//   unchanged so a callback is rebuilt exactly when it was.
//   @decision Michael 17/10: nothing is forbidden completely: a status (ΕΥ, leave…), rest, weekend or capability passes
//   with a reason. Already in another seat: swap if the seat has someone, else move (or both, with a reason).
// Covering test: test/screens-main.test.ts, test/status-fix.test.ts, test/guard-page-view.test.ts.
import { useCallback } from 'react';
import { postTxt, type AppState, type Person, type Post } from '../../../../shared/domain';
import type { ISODate } from '../../../../shared/dates';
import { nextFor, pickPeople, postOf, swapCheck } from '../../../../shared/rules';
import { rkShort } from '../../../entities/person';
import { onceKeyOfCadre, onceKeyOfPid } from '../../../../core/duty/dutyOnce';
import { stayPos } from '../../../../core/duty/stay';
import { stayEndText } from '../../../features/stay-put';
import { autofillDay, swapText, TWO_RULE_TXT } from './guardTexts';
import type { GuardBase } from './useGuardBase';
import type { GuardState, StayAsk } from './useGuardState';

/**
 * «Ίδια άτομα για Χ μέρες» (main #435): a change by hand inside a period (not on its last day, not the same person)
 * asks «Μόνο αυτή τη μέρα / Ως το τέλος της περιόδου». @param cur who holds the seat now
 */
function stayAskOf(x: Post, date: ISODate, cur: number | undefined, a: Omit<StayAsk, 'left'>): StayAsk | null {
  const ps = stayPos(x.stay, date);
  return ps && ps.n < ps.days && cur !== a.pid ? { ...a, left: ps.days - ps.n } : null;
}

/** The toast after a seat was changed: who went in (instead of whom), where, how far, and the notes. */
function assignText(s: AppState, x: Post, date: ISODate, pid: number | null, who: Person | undefined, was: Person | undefined, toEnd: boolean, printed: unknown, dropOut: boolean): string {
  return (
    (pid ? rkShort(who!) + (was ? ' αντί για ' + rkShort(was) : '') + ' σε ' : 'Κενή η θέση ') +
    postTxt(x) +
    (toEnd && pid ? stayEndText(s, x, date, pid) : '') +
    (dropOut && pid ? ' · Η έξοδός του ακυρώθηκε' : '') +
    (printed ? ' · Είχε βγει Excel: χρειάζεται νέα εκτύπωση' : '')
  );
}

/**
 * @param b the base hooks of the screen
 * @param s the small state of the screen
 * @returns `assign`, `blocked`, `swap`, `next` (callbacks) and `autofill`
 */
export function useGuardActions(b: GuardBase, s: GuardState) {
  const { state, run, undoMark, toast, date, g, posts, pm, printed, once } = b;
  const { skipped, setSkipped, setForce, setStayAsk } = s;
  const assign = useCallback(
    async (k: string, pid: number | null, instead?: number, reason?: string, move?: string, toEnd?: boolean, dropOut?: boolean) => {
      const x = posts.find((q) => q.k === k)!;
      const ask = pid && toEnd === undefined ? stayAskOf(x, date, g[k], { k, pid, instead, reason, move, dropOut }) : null;
      if (ask) return setStayAsk(ask);
      const who = pid ? pm.get(pid) || pickPeople(state).find((q) => q.id === pid) : undefined; // a cadre member with no seat number yet: assign gives it
      const ns = await run({ t: 'assign', date, k, pid, force: reason, move, ...(toEnd ? { toEnd: true } : {}), ...(dropOut ? { dropOut: true } : {}), ...(who?.cid ? { cid: who.cid } : {}) }, false);
      // a 2nd duty on the same day: asks how many count (main #414)
      if (ns && pid) once.ask(state, ns, [date], [who?.cid ? onceKeyOfCadre(who.cid) : onceKeyOfPid(pid)]);
      if (ns) toast({ text: assignText(state, x, date, pid, who, pm.get(instead ?? 0), !!toEnd, printed, !!dropOut), actions: [undoMark()] });
    },
    [date, printed, state],
  );
  const blocked = useCallback(
    (k: string, p: Person, why: string, both?: boolean) => {
      const other = postOf(state, date, p.id, k);
      // Q7 (P-205): a second duty on the same day in a training centre: by hand, with a reason, he stays in both
      if (both && other) {
        setForce({ k, p, why: 'Έχει ήδη ' + postTxt(other) + '. ' + TWO_RULE_TXT, reason: '' });
        return;
      }
      if (other && g[k]) {
        const chk = swapCheck(state, date, k, other.k);
        if (chk.hard) {
          toast({ tone: 'bad', title: 'Δεν γίνεται ανταλλαγή.', text: chk.hard });
          return;
        }
        if (chk.soft) {
          setForce({ k, p, why: chk.soft, reason: '', swapWith: other.k });
          return;
        }
        swap(k, other.k);
        return;
      }
      if (other) {
        setForce({ k, p, why: 'Είναι ήδη ' + postTxt(other) + '.', reason: '', move: other.k });
        return;
      }
      setForce({ k, p, why, reason: '' });
    },
    [date, state],
  );
  const swap = useCallback(
    async (a: string, c: string, reason?: string) => {
      const pa = g[a];
      const pb = g[c];
      if (await run({ t: 'swapPosts', date, a, b: c, force: reason }, false))
        toast({
          text: swapText(state.settings, date, pm, a, c, pa, pb),
          actions: [undoMark()],
        });
    },
    [date, state],
  );
  // «Επόμενος»: the next in the fair order, with the same rules; press again for the one after.
  const next = useCallback(
    async (k: string) => {
      const cur = g[k];
      const skip = [...(skipped[k] || []), ...(cur ? [cur] : [])];
      const pid = nextFor(state, date, k, skip);
      if (!pid) {
        toast({ text: 'Δεν υπάρχει άλλος που να επιτρέπεται σε αυτή τη θέση' });
        return;
      }
      setSkipped({ ...skipped, [k]: skip });
      await assign(k, pid, cur);
    },
    [date, state, skipped],
  );
  const autofill = autofillDay(run, toast, undoMark, date, b.fr, (ns) => once.ask(state, ns, [date]), b);
  return { assign, blocked, swap, next, autofill };
}

/** What {@link useGuardActions} returns. */
export type GuardActions = ReturnType<typeof useGuardActions>;

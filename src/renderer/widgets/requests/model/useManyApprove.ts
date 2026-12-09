// «Έγκριση επιλεγμένων»: the ticks, the one approval, the question and the seats that emptied (PR 2.6).
// Purpose: `useManyApprove`, the state and actions of the card for many requests; `useRequestsCard` puts it together
//   with the single answers.
// Does NOT: draw anything (ui/RequestsMany.tsx does) or approve one request (`decide` of the card does).
// Owner layer: renderer/widgets/requests. Why: P-106 (a, c): six soldiers with the same leave took six approvals; the
//   approvals go as ONE command `approveMany` = one undo.
// Covering test: test/pr26-requests-ui.test.ts.
import { useState } from 'react';
import { isAbsence } from '../../../../core/statuses/overlap';
import type { PersonRequest } from '../../../../shared/domain';
import { approvalPlan } from '../../../../shared/rules';
import { useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import { approvedOf, seatLosses, stillEmpty, type SeatLoss } from './duties';

/**
 * @param shown - the requests on the screen, in order (this day, then other days)
 * @param answered - called with the ids that got an answer, so their rows stay where they are
 */
export function useManyApprove(shown: PersonRequest[], answered: (ids: string[]) => void) {
  const { state, run, today, undoMark, lastText } = useStore();
  const toast = useToast();
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const [lost, setLost] = useState<SeatLoss[]>([]);
  const [manyAsk, setManyAsk] = useState<PersonRequest[] | null>(null);
  const waiting = shown.filter((r) => !r.decision);
  const many = waiting.filter((r) => ticked.has(r.id));
  const flip = (id: string) => setTicked((t) => new Set(t.has(id) ? [...t].filter((x) => x !== id) : [...t, id]));
  const tickAll = (on: boolean) => setTicked(new Set(on ? waiting.map((r) => r.id) : []));
  const untick = (id: string) => setTicked((t) => new Set([...t].filter((x) => x !== id)));
  const addLost = (losses: SeatLoss[]) => setLost((l) => [...l, ...losses]);
  const goMany = async (rs: PersonRequest[]) => {
    const plans = rs.map((r) => ({ losses: seatLosses(state, r, today), plan: approvalPlan(state, r, today) }));
    // the new leaves show first where leaves overlap (the default of the single approval)
    const top = plans.some((x) => x.plan?.overlaps.some((o) => isAbsence(o.status)));
    if (!(await run({ t: 'approveMany', ids: rs.map((r) => r.id), ...(top ? { top: true } : {}) }, false))) return;
    // the command may leave some out («Δεν έγιναν: …»): only the real ones are answered, the toast says its words
    const text = lastText?.() || '';
    const done = approvedOf(state, rs, text);
    const doneIds = new Set(done.map((r) => r.id));
    answered([...doneIds]);
    setTicked(new Set());
    addLost(plans.filter((_, i) => doneIds.has(rs[i].id)).flatMap((x) => x.losses));
    toast({
      text: text || (done.length === 1 ? 'Εγκρίθηκε 1 αίτηση.' : 'Εγκρίθηκαν ' + done.length + ' αιτήσεις.'),
      actions: [undoMark()],
    });
  };
  // overlaps and days in the past ask once for all of them; duties that empty are written on the rows already
  const approveMany = () => {
    const askable = many.some((r) => {
      const plan = r.leave ? approvalPlan(state, r, today) : null;
      return !!plan && (plan.overlaps.length > 0 || plan.past.length > 0);
    });
    if (askable) setManyAsk(many);
    else goMany(many);
  };
  return {
    ticked,
    flip,
    tickAll,
    untick,
    addLost,
    many,
    waiting,
    approveMany,
    goMany,
    manyAsk,
    setManyAsk,
    seatsNow: stillEmpty(state, lost),
  };
}

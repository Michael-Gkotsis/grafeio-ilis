// State of the «Αιτήσεις» card.
// Purpose: `useRequestsCard`, all hooks of `RequestsCard` in the order the screen always called them, and the answers.
// Does NOT: draw anything (ui/RequestsCard.tsx does).
// Owner layer: renderer/widgets/requests. Why: moved verbatim from screens/other.ts (Phase 6.0).
// Covering test: test/screens-main.test.ts, test/requests.test.ts.
import { useMemo, useState } from 'react';
import { isWaiting, type PersonRequest } from '../../../../shared/domain';
import { approvalPlan, personMap, type StatusPlan } from '../../../../shared/rules';
import { rkShort } from '../../../entities/person';
import { useNav, useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import { fnShown } from '../../../shared/lib/functions';
import { asksFirst, seatLosses } from './duties';
import { needsHour, usualHour } from './hourAsk';
import { gateSays } from '../../../entities/leave-limit';
import { requestFree, requestGate } from './leaveGate';
import { useManyApprove } from './useManyApprove';
import { decisionToast, sortedRequests } from './view';

/** All the state and derived data `RequestsCard` draws from. */
export type RequestsCardModel = ReturnType<typeof useRequestsCard>;

/** @param date ISODate of the ΗΚΑΙ whose requests are listed. */
export function useRequestsCard(date: string) {
  const { state, run, today, undoMark } = useStore();
  // the requests answered during this visit stay where they are (P-107): a row that leaves the list moves the next one
  // under the pointer
  const [answered, setAnswered] = useState<ReadonlySet<string>>(new Set());
  const toast = useToast();
  const nav = useNav();
  const [edit, setEdit] = useState<Partial<PersonRequest> | null>(null);
  const pm = useMemo(() => personMap(state.people), [state.people]);
  const list = useMemo(
    () =>
      sortedRequests(
        state.requests.filter((r) => r.date === date),
        pm,
      ),
    [state.requests, pm, date],
  );
  // requests of other days that are not answered yet, and the old ones without an answer (old) below them
  const other = useMemo(
    () =>
      sortedRequests(
        state.requests.filter((r) => r.date !== date && (!r.decision || answered.has(r.id))),
        pm,
      ),
    [state.requests, pm, date, answered],
  );
  const waitN = other.filter(isWaiting).length;
  // the answers of many at once («Έγκριση επιλεγμένων»); its rows stay where they are too
  const bulk = useManyApprove([...list, ...other], (ids) => setAnswered((a) => new Set([...a, ...ids])));
  const [ask, setAsk] = useState<{ r: PersonRequest; plan: StatusPlan; hour?: string } | null>(null);
  const del = async (r: PersonRequest) => {
    if (await run({ t: 'deleteRequest', id: r.id }, false))
      toast({ text: 'Διαγράφηκε η αίτηση του ' + rkShort(pm.get(r.pid)!), actions: [undoMark()] });
  };
  // top: the new leave shows in the grids where it overlaps another (Michael, 28/11)
  // `typed` = the days not charged that the window showed; an approval with no window takes the proposed number
  const decide = async (r: PersonRequest, ok: boolean | null, top?: boolean, fromTime?: string, typed?: number) => {
    const losses = ok ? seatLosses(state, r, today) : [];
    const free = ok ? (typed ?? requestFree(state, r)) : 0;
    if (!(await run({ t: 'decideRequest', id: r.id, ok, ...(top ? { top: true } : {}), ...(fromTime ? { fromTime } : {}), ...(free ? { free } : {}) }, false))) return;
    setAnswered((a) => new Set(a).add(r.id));
    bulk.untick(r.id);
    if (losses.length) bulk.addLost(losses);
    toast({ text: decisionToast(r, ok, pm.get(r.pid)!), actions: [undoMark()] });
  };
  // «Εγκρίθηκε» on a leave request (Λ1, Λ2): the same check as the declaration; an overlap with another leave,
  // duties that become empty or days in the past ask first
  const approve = (r: PersonRequest) => {
    const plan = approvalPlan(state, r, today);
    // Q1 (P-117): a leave with no departure hour asks for it, with the usual hour (the first exit of that day) written in
    const hour = needsHour(r) ? usualHour(state, r) : undefined;
    // G1 part 3: a warning or a block of the limits also asks
    const gate = requestGate(state, r, today);
    if (plan && (hour || asksFirst(plan, fnShown(state.settings, 'guard')) || (gate && gateSays(gate))))
      setAsk({ r, plan, hour });
    else decide(r, true);
  };
  return { ...bulk, state, today, nav, edit, setEdit, pm, list, other, waitN, ask, setAsk, del, decide, approve };
}

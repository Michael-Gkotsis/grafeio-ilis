// The state of the window «Εκτός δύναμης…»: the draft, what the move touches and the save (PR 2.1).
// Purpose: `useLeave`.
// Does NOT: draw anything (ui/LeaveDialog.tsx) or decide the texts (model/leaveView.ts).
// Owner layer: renderer/features/leave-strength. Why: keeps the dialog under the size limit.
// Covering test: test/pr21-leave-view.test.ts.
import { useMemo, useState } from 'react';
import { nowHM } from '../../../../shared/dates';
import { leaveImpact } from '../../../../core/people/leaveGroup';
import { useNav, useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import { useNamedForms } from './useNamedForms';
import { impactRows, leaveMiss, leaveReason, leaveToast, type LeaveDraft } from './leaveView';

/** The draft (date and hour start at today and now), the lines before the save and `save` (ONE command = one undo). */
export function useLeave(pids: number[], onClose: () => void, onDone?: () => void) {
  const { state, run, today, undoMark } = useStore();
  const toast = useToast();
  const nav = useNav();
  const [d, setD] = useState<LeaveDraft>({
    on: today,
    at: nowHM(),
    why: 'ΜΕΤΑΘΕΣΗ',
    other: '',
    where: '',
    unassign: true,
  });
  const set = (p: Partial<LeaveDraft>) => setD((x) => ({ ...x, ...p }));
  const due = d.on <= today;
  const impact = useMemo(
    () => leaveImpact(state, pids, d.on, d.at, today),
    [state.guards, state.statuses, state.people, state.assets, state.settings, pids, d.on, d.at, today],
  );
  // PR 2.15: the unit's forms whose map writes one of these men by name (a typed name does not follow him out)
  const forms = useNamedForms(state.people.filter((p) => pids.includes(p.id)));
  const save = async () => {
    const cmd = {
      t: 'leaveStrength',
      pids,
      on: d.on,
      at: d.at,
      why: leaveReason(d),
      where: d.where.trim() || undefined,
      unassign: due && d.unassign,
    } as const;
    if (!(await run(cmd, false))) return;
    const first = impact.seats[0];
    toast({
      text: leaveToast(pids.length, d.on, today, impact.seats.length),
      actions: [
        ...(first ? [{ label: 'Δες τις', fn: () => nav.go('guard', { guardDate: first.date }) }] : []),
        undoMark(),
      ],
    });
    onDone?.();
    onClose();
  };
  return {
    d,
    set,
    due,
    today,
    impact,
    rows: impactRows(impact, d, today, due, forms),
    miss: leaveMiss(d, pids.length),
    save,
  };
}

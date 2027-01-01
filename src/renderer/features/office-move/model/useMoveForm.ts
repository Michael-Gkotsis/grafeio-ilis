// The state of the dialog «Μετάθεση / Απόσπαση σε άλλο γραφείο…» (L3.7): the fields, the check and the send.
//
// Purpose: `useMoveForm` holds kind, office, day, «Έως», «Γιατί», the busy flag and the error, and `send` (the two orders).
// Does NOT: draw anything or know how an order is made (model/plan.ts). Owner layer: renderer/features/office-move.
// Covering test: test/levels-office-move-ui.test.ts.
import { useState } from 'react';
import type { ISODate } from '../../../../shared/dates';
import type { Person } from '../../../../shared/domain';
import { useScope, useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import { moveProblem, sendMove, type MoveKind, type MoveOffice } from './plan';
import { useCarryLine } from './useCarryLine';
import { moveToast } from './words';

/** What the form needs: the man, the office he leaves, the offices he can go to, today and what to do when it is done. */
export interface MoveFormIn {
  p: Person;
  from: MoveOffice;
  offices: MoveOffice[];
  today: ISODate;
  onClose: () => void;
}

/** The form. With ONE office to go to it is already chosen. */
export function useMoveForm({ p, from, offices, today, onClose }: MoveFormIn) {
  const toast = useToast();
  const { noteOrder } = useScope();
  const { state } = useStore(); // the copy of the office he leaves
  const [kind, setKind] = useState<MoveKind>('transfer');
  const [toId, setToId] = useState(offices.length === 1 ? offices[0].id : '');
  const [on, setOn] = useState<ISODate>(today);
  const [until, setUntil] = useState('');
  const [why, setWhy] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const to = offices.find((o) => o.id === toId);
  const carry = useCarryLine(p.id, toId);
  const problem = moveProblem({ kind, on, until, to: to?.id }, today);
  const send = async () => {
    if (busy || !to || problem) return;
    setBusy(true);
    setError('');
    try {
      const r = await sendMove(
        p,
        { kind, from, to, on, ...(until && { until }), why, fields: state.ownFields },
        (...a) => window.api.orgOrder(...a),
      );
      if (!r.ok) {
        if (r.waiting) noteOrder?.(); // the first order is kept in the own database
        setError(r.error);
        return;
      }
      toast({ text: moveToast(r.texts) });
      noteOrder?.(); // one note for each order sent
      noteOrder?.();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Οι εντολές δεν στάλθηκαν.');
    } finally {
      setBusy(false);
    }
  };
  return { kind, setKind, toId, setToId, on, setOn, until, setUntil, why, setWhy, busy, error, problem, carry, send };
}

/** What `useMoveForm` gives. */
export type MoveForm = ReturnType<typeof useMoveForm>;

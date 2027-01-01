// The line of the move dialog about own fields: which values go with the man and which will not.
//
// Purpose: `carryWords` (pure) and `useCarryLine(pid, toId)`: the same rules the office he goes to will use (`planCarry`),
//   judged on the copy of that office.
// Does NOT: send anything, or say a word when the man has no own values or the copy cannot be read.
// Owner layer: renderer/features/office-move. Covering test: test/own-fields-move.test.ts.
import { useEffect, useState } from 'react';
import type { OwnField } from '../../../../core/model/ownField';
import { carriedValues, planCarry, threeOf } from '../../../../core/people/ownTake';
import { useStore } from '../../../shared/model';

/** «Πάνε και τα πεδία: «Α». Δεν υπάρχουν εκεί: «Β».», or '' when no own value of his would travel. */
export function carryWords(
  from: readonly OwnField[] | undefined,
  to: readonly OwnField[] | undefined,
  pid: number,
): string {
  const { own, over } = carriedValues(from, pid);
  const plan = planCarry(to, own);
  const names = (list: string[]) => threeOf(list.map((n) => `«${n}»`)) + '.';
  return [
    plan.go.length ? 'Πάνε και τα πεδία: ' + names(plan.go) : '',
    plan.missing.length ? 'Δεν υπάρχουν εκεί: ' + names(plan.missing) : '',
    plan.bad.length ? 'Δεν ταιριάζει η τιμή: ' + names(plan.bad) : '',
    over.length ? 'Δεν χωράνε στην εντολή: ' + names(over) : '',
  ]
    .filter(Boolean)
    .join(' ');
}

/** The line for the chosen office; '' until its copy is read. */
export function useCarryLine(pid: number, toId: string): string {
  const { state } = useStore();
  const [line, setLine] = useState('');
  const fields = state.ownFields;
  useEffect(() => {
    setLine('');
    if (!toId || !carriedValues(fields, pid).own.length) return;
    let live = true;
    const read = async () => {
      try {
        const r = await window.api.orgMirror(toId);
        if (live && r.ok) setLine(carryWords(fields, r.state.ownFields, pid));
      } catch {
        // no copy to judge by: the dialog says nothing
      }
    };
    void read();
    return () => {
      live = false;
    };
  }, [fields, pid, toId]);
  return line;
}

// The press on a choice of a row of «Εξοδούχοι», and the duty of tomorrow of the men with «Διανυκτέρευση».
// Purpose: `useOutsChoice` gives `set` (stable: it sets the choice and the remark «Βγαίνει ΩΩ:ΛΛ (τέλος υπηρεσίας)») and `dnDuty`
//   (person id → «Θ3α 14:00», the duty of the next day of a man who has ΔΝ in the draft).
// Does NOT: save anything (outsActions.ts) or draw (ui/).
// Owner layer: renderer/pages/outs. Why: PR 2.21 (Q6 P-155 a; P-099 a, P-126 g): the exit of a man whose duty is still running starts
//   when his duty ends, and a ΔΝ before a duty warns at the press. Moved out of useOuts.ts to keep it small.
// Covering test: test/pr221-outs-press.test.ts.
import { useCallback, useMemo, useRef } from 'react';
import { addDays, type ISODate } from '../../../../shared/dates';
import type { AppState, Person } from '../../../../shared/domain';
import { dutyEndsAfterOut } from '../../../../core/outs/autoOut';
import { dutyAt } from '../../../../shared/weekend';
import { isEndRemark, withEndNotes } from './outsPress';
import { withChoice, type OutDraft, type OutVal } from './view';

type SetNotes = (v: (n: Record<number, string>) => Record<number, string>) => void;

/** The stable `set` of a row and the `dnDuty` map. */
export function useOutsChoice(
  state: AppState,
  date: ISODate,
  people: Person[],
  draft: OutDraft,
  setDraft: (v: (d: OutDraft) => OutDraft) => void,
  setNotes: SetNotes,
) {
  // a ref keeps `set` the same function: the rows are memoised and must not all draw again when the state changes
  const endsRef = useRef(new Map<number, number>());
  endsRef.current = useMemo(
    () => dutyEndsAfterOut(state, date),
    [state.guards, state.settings, state.rules, state.dayPlan, date],
  );
  const set = useCallback((pid: number, v: OutVal | null) => {
    setDraft((d) => withChoice(d, pid, v));
    setNotes((n) =>
      v
        ? withEndNotes(n, [pid], endsRef.current)
        : isEndRemark(n[pid])
          ? Object.fromEntries(Object.entries(n).filter(([k]) => Number(k) !== pid))
          : n,
    );
  }, []);
  const nextDay = addDays(date, 1);
  const dnDuty = useMemo(
    () =>
      Object.fromEntries(
        people
          .filter((p) => draft[p.id] === 'DN')
          .flatMap((p) => {
            const d = dutyAt(state, nextDay, p.id);
            return d ? [[p.id, d.label + (d.time ? ' ' + d.time : '')] as const] : [];
          }),
      ) as Record<number, string>,
    [state.guards, state.dutyLog, state.settings, nextDay, people, draft],
  );
  return { set, dnDuty };
}

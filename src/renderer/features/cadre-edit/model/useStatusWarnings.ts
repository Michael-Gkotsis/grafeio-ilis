// The leave warnings of the «Κατάσταση» dialog.
// Purpose: `useStatusWarnings` tells when the status being typed takes a leave kind below 0 (`over`) or an exemption below 0
//   (`apalOver`). The dialog shows them as warnings; it never blocks (Michael 17/11).
// Does NOT: write anything or draw the alerts (ui/StatusWarnings.tsx).
// Owner layer: renderer/features/cadre-edit. Why: ported from main (screens/cadre.ts StatusDialog); a hook of its own keeps
//   `StatusDialog` short.
// Covering test: test/cadre-leave-screens.test.ts.
import { useMemo } from 'react';
import { apalLeft, leaveOverdraft } from '../../../../shared/cadreBalance';
import { cadreAbsOf } from '../../../../shared/ranks';
import type { Cadre, CadreAbs } from '../../../../shared/domain';
import { useStore } from '../../../shared/model';

/** The status as typed: its kind and days (ISODate). */
export interface StatusDraftRange {
  kind: string;
  from: string;
  to: string;
  /** Days not charged. */
  free?: number;
}

/**
 * @param c - the member
 * @param abs - the status being changed (its own days do not count twice), or none for a new one
 * @param f - the draft
 * @param bad - the draft has «Έως» before «Από»: no warning then
 * @returns `over`: leave kinds that would end below 0 `{ name, year, left }`; `apalOver`: the exemptions that would be left
 *   (below 0), or `null` when the kind is not «Απαλλαγή» or enough are left
 */
export function useStatusWarnings(c: Cadre, abs: CadreAbs | undefined, f: StatusDraftRange, bad: boolean) {
  const { state, today } = useStore();
  const lists = state.settings.lists;
  const over = useMemo(
    () => (bad ? [] : leaveOverdraft(state, c.id, { id: abs?.id, ...f })),
    [state.cadreAbs, state.cadreGrants, state.settings, c.id, abs?.id, f.kind, f.from, f.to, f.free, bad],
  );
  const apalOver = useMemo(() => {
    if (bad || cadreAbsOf(f.kind, lists)?.[0] !== 'apal') return null;
    const rest = state.cadreAbs.filter(
      (a) => a.id !== abs?.id && !(a.cid === c.id && a.from <= f.to && f.from <= a.to),
    );
    const left = apalLeft(
      { ...state, cadreAbs: [...rest, { id: '', cid: c.id, kind: f.kind, from: f.from, to: f.to }] },
      c,
      Number(f.to.slice(0, 4)),
      today,
    );
    return left < 0 ? left : null;
  }, [
    state.cadreAbs,
    state.guards,
    state.dutyLog,
    state.cadreGrants,
    state.settings,
    c,
    abs?.id,
    f.kind,
    f.from,
    f.to,
    bad,
  ]);
  return { over, apalOver };
}

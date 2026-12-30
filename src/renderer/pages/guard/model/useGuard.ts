// Everything the «Υπηρεσίες» screen reads and calls, built from the hooks of model/ in the order the screen always
// called them.
// Purpose: `useGuard`, one object for `GuardScreen` and its parts.
// Does NOT: draw anything (ui/) or hold the pure rules (model/guardView.ts).
// Owner layer: renderer/pages/guard. Why: moved verbatim from screens/guard.ts (Phase 6); hook order: base, data,
//   state, actions, focus, exception count.
// Covering test: test/screens-main.test.ts, test/guard-page-view.test.ts.
import { useMemo } from 'react';
import { useSwapDuties } from '../../../widgets/swap-duties';
import { frouraName } from '../../../../shared/fileNames';
import { spreadCounts, spreadLine } from '../../../../core/org';
import { useOrg, usePool, useShownUnit } from '../../../shared/model';
import { afWhyOf, pskOf, skipCount } from './guardView';
import { useGuardActions } from './useGuardActions';
import { useGuardBase } from './useGuardBase';
import { useGuardData } from './useGuardData';
import { useGuardFocus } from './useGuardFocus';
import { useGuardState } from './useGuardState';
import { useRuleBreaks } from './useRuleBreaks';

/** All of the screen's state, data and actions in one object. */
export function useGuard() {
  const b = useGuardBase();
  const sw = useSwapDuties(); // «Ανταλλαγή υπηρεσιών» (main #436): `sw.open` from a seat, `sw.node` in the screen
  const d = useGuardData(b);
  const s = useGuardState(b);
  const a = useGuardActions(b, s);
  const f = useGuardFocus(b, s);
  const rb = useRuleBreaks(b); // seats that break a rule now (core/duty/ruleBreaks.ts)
  const { state, today, date, ex, phase } = b;
  // Exceptions in force now or coming.
  const skipN = useMemo(() => skipCount(state.people, today), [state.people, today]);
  const { people } = d;
  // Why «Συμπλήρωσε αυτόματα» is grey (UX Μ5), the weekend of the day, the file name and the export of the day.
  const afWhy = afWhyOf(s.locked, people.length, b.empty.length);
  const psk = pskOf(date);
  const fileName = frouraName(state.settings, phase, date);
  // L4.3: the men of the offices below on the seats of the day (nothing with no pool)
  const { pools } = usePool();
  const { org } = useOrg();
  const unitNoun = useShownUnit().nom;
  const spread = useMemo(
    () => (pools.length ? spreadLine(spreadCounts(b.g, pools, org?.self.name || unitNoun)) : ''),
    [pools, b.g, org?.self, unitNoun],
  );
  const exportX = () => ex('froura', date, 'η κατάσταση υπηρεσιών', false, undefined, b.hpF.take());
  return { ...b, ...d, ...s, ...a, ...f, ...rb, sw, pools, spread, skipN, afWhy, psk, fileName, exportX };
}

/** What {@link useGuard} returns. */
export type Guard = ReturnType<typeof useGuard>;

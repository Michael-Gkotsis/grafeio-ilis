// State of the section «Κανόνες αδειών στρατιωτών»: the rows, which window is open and the three actions.
// Purpose: `useLeaveRules` gives `LeaveRules` its rows and runs ONE `setSettings` for each press (one undo).
// Does NOT: draw anything (ui/LeaveRules.tsx) or hold the words and rules (model/leaveRulesView.ts).
// Owner layer: renderer/features/list-edit. Why: G1 part 2 (Michael 17/12, mockups 1 and 2).
// Covering test: test/leave-rules-ui.test.ts.
import { useMemo, useState } from 'react';
import { commonPerMonth, type FullRule } from '../../../../core/leaves/rules';
import { useStore } from '../../../shared/model';
import { commonCmd, resetCmd, resetPlan, ruleCmd, ruleRows } from './leaveRulesView';

/** What is open: a window of one kind, of the common limit, or the question of the reset. */
export type RuleOpen = { w: 'rule'; key: string } | { w: 'common' } | { w: 'reset' } | null;

/** Everything `LeaveRules` reads and calls. */
export function useLeaveRules() {
  const { state, run } = useStore();
  const s = state.settings;
  const [open, setOpen] = useState<RuleOpen>(null);
  const rows = useMemo(() => ruleRows(s), [s.lists, s.leaveRules, s.border]);
  const perMonth = commonPerMonth(s);
  const plan = resetPlan(s);
  const close = () => setOpen(null);
  const done = async (cmd: Parameters<typeof run>[0]) => {
    if (await run(cmd, false)) close();
  };
  return {
    rows,
    perMonth,
    plan,
    open,
    setOpen,
    close,
    saveRule: (r: FullRule) => done(ruleCmd(s, r)),
    saveCommon: (n: number) => done(commonCmd(n)),
    reset: () => done(resetCmd()),
  };
}
export type LeaveRulesModel = ReturnType<typeof useLeaveRules>;

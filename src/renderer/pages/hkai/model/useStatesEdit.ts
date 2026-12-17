// The changes of «Στήσιμο › Καταστάσεις»: the column of a state, the name of an own column, a new own column.
// Purpose: `useStatesEdit` sends the commands that already exist: ONE `setSettings` of `lists` for the column of a state (the
//   same shapes the list editor and «Στήλη ΗΚΑΙ ανά κατάσταση» write) and ONE `setHkCols` for own columns (like
//   «Δικές μου στήλες»). One undo each.
// Does NOT: decide what can change (core/hkai/hkStateEdit.ts) or draw.
// Owner layer: renderer/pages/hkai. Why: PC.6a (Michael 15/12): no new stored setting, no new command.
// Covering test: test/pc6a-setup-page.test.ts.
import type { HkFeed } from '../../../../core/hkai/hkStates';
import type { ResetPlan } from '../../../../core/hkai/hkStateReset';
import { withFeedCol } from '../../../../core/hkai/hkStateEdit';
import { HK_COLS_MAX, hkColsOf } from '../../../../shared/ranks';
import type { HkColInput } from '../../../../shared/hkCols';
import { HK } from '../../../../shared/unit';
import { useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';

/** What the page can change. */
export interface StatesEdit {
  /** Every state back to the default column: ONE `setSettings`. */
  reset: (plan: ResetPlan) => Promise<boolean>;
  /** The state `f` counts in column `col` from now on. */
  setCol: (f: HkFeed, col: string) => Promise<boolean>;
  /** Name and short name of the own column `key`. */
  rename: (key: string, name: string, short: string) => Promise<boolean>;
  /** A new own column at the end of its group. */
  add: (name: string, grp: 'kol' | 'abs') => Promise<boolean>;
  /** The unit already has the most own columns. */
  full: boolean;
}

/** The hook. */
export function useStatesEdit(): StatesEdit {
  const { state, run } = useStore();
  const toast = useToast();
  const own = (): HkColInput[] =>
    hkColsOf(state.settings.lists).map((x) => ({ key: x.key, name: x.name, grp: x.grp, short: x.short || '' }));
  const saveCols = async (cols: HkColInput[], text: string) => {
    const ok = await run({ t: 'setHkCols', cols }, false);
    if (ok) toast({ text });
    return !!ok;
  };
  return {
    full: own().length >= HK_COLS_MAX,
    setCol: async (f, col) => {
      const plan = withFeedCol(state.settings, f, col);
      if (!plan) return false;
      return !!(await run({ t: 'setSettings', settings: { lists: plan.lists }, text: plan.text }, false));
    },
    reset: async (plan) =>
      !!(await run({ t: 'setSettings', settings: { lists: plan.lists }, text: plan.text }, false)),
    rename: (key, name, short) =>
      saveCols(
        own().map((x) => (x.key === key ? { ...x, name: name.trim(), short: short.trim() } : x)),
        'Η στήλη της ' + HK() + ' αποθηκεύτηκε.',
      ),
    add: (name, grp) =>
      saveCols([...own(), { name: name.trim(), grp, short: '' }], 'Η νέα στήλη μπήκε στην ' + HK() + '.'),
  };
}

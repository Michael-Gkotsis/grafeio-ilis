// State of the «Άδειες και απαλλαγές στελεχών» card.
// Purpose: `useCadreLeave` holds the unsaved form of the leave kinds (days a year, which statuses use them, for all or only
//   for those given), the way days count, and the exemption rules, and saves them as the `cadreLeave` setting.
// Does NOT: draw anything (ui/sections/CadreLeaveCard.tsx) or compute balances (core/cadre/balance.ts).
// Owner layer: renderer/pages/settings. Why: ported from main (screens/cadreLeave.ts CadreLeaveCard, Michael 17/11).
// Covering test: test/cadre-leave-screens.test.ts.
import { useMemo, useState } from 'react';
import { leaveCfgOf } from '../../../../shared/cadreBalance';
import { cadreAbsKinds } from '../../../../shared/ranks';
import { usePending } from '../../../shared/lib/pending';
import { useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import type { CadreLeaveCfg, LeaveQuota } from '../../../../shared/domain';

/** The form: the numbers of the exemptions stay as typed text until they are saved. */
export interface LeaveForm {
  quotas: LeaveQuota[];
  count: CadreLeaveCfg['count'];
  apalPerDuty: string;
  apalHolExtra: string;
  apalExpire: CadreLeaveCfg['apalExpire'];
  /** «Δείχνε ως πότε να πάρει κάθε απαλλαγή». */
  apalDue: boolean;
}

const formOf = (cfg: CadreLeaveCfg): LeaveForm => ({
  quotas: cfg.quotas.map((q) => ({ ...q, kinds: [...q.kinds] })),
  count: cfg.count,
  apalPerDuty: String(cfg.apalPerDuty),
  apalHolExtra: String(cfg.apalHolExtra),
  apalExpire: cfg.apalExpire,
  apalDue: cfg.apalDue !== false,
});

/** A typed number: 0 or more (a comma counts as the decimal point), else `NaN`. */
export const leaveNum = (v: string): number => {
  const x = Number(String(v).replace(',', '.'));
  return Number.isFinite(x) && x >= 0 ? x : Number.NaN;
};

/**
 * Everything the card reads and calls.
 * @returns `f` and `setF` (the form), `dirty`, `bad` (a field is wrong: no name, bad days), `kinds` and `kname` (the
 *   statuses of the cadre and their names), `setQ` (change one kind), `used` (a kind was given to somebody), `save`
 */
export function useCadreLeave() {
  const { state, run } = useStore();
  const toast = useToast();
  const [f, setF] = useState(() => formOf(leaveCfgOf(state.settings)));
  const dirty = JSON.stringify(f) !== JSON.stringify(formOf(leaveCfgOf(state.settings)));
  const kinds = useMemo(() => cadreAbsKinds(state.settings.lists), [state.settings.lists]);
  const kname = (k: string) => kinds.find((x) => x[0] === k)?.[1] || k;
  const bad =
    f.quotas.some((q) => !q.name.trim() || !Number.isFinite(q.perYear) || q.perYear < 0) ||
    Number.isNaN(leaveNum(f.apalPerDuty)) ||
    Number.isNaN(leaveNum(f.apalHolExtra));
  const setQ = (id: string, patch: Partial<LeaveQuota>) =>
    setF({ ...f, quotas: f.quotas.map((q) => (q.id === id ? { ...q, ...patch } : q)) });
  const save = async () => {
    if (bad) return false;
    const cfg = {
      quotas: f.quotas.map((q) => ({ ...q, name: q.name.trim() })),
      count: f.count,
      apalPerDuty: leaveNum(f.apalPerDuty),
      apalHolExtra: leaveNum(f.apalHolExtra),
      apalExpire: f.apalExpire,
      // only «off» is stored; missing = on
      ...(f.apalDue ? {} : { apalDue: false as const }),
    };
    const ok = await run(
      {
        t: 'setSettings',
        settings: { cadreLeave: cfg },
        text: 'άδειες και απαλλαγές στελεχών (' + cfg.quotas.map((q) => q.name + ' ' + q.perYear).join(', ') + ')',
      },
      false,
    );
    // The form shows what was stored (e.g. «0,5» → «0.5»).
    if (ok) {
      setF(formOf(leaveCfgOf(ok.settings)));
      toast({ text: 'Αποθηκεύτηκαν οι άδειες και οι απαλλαγές των στελεχών' });
    }
    return ok;
  };
  usePending(dirty, {
    label: 'Άδειες και απαλλαγές στελεχών',
    save,
    discard: () => setF(formOf(leaveCfgOf(state.settings))),
  });
  const used = (id: string) => (state.cadreGrants || []).some((g) => g.quota === id);
  return { f, setF, dirty, bad, kinds, kname, setQ, used, save };
}

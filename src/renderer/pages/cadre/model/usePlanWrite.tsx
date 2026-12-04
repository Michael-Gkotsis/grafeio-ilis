// What the leave plan writes and exports.
// Purpose: `usePlanWrite` writes a picked range (a status as an ordinary `CadreAbs`, «Δεν θέλει υπηρεσία», or a clear), asks
//   first when the range falls on an existing status (`ask`), and exports the month to Excel or to the print preview.
// Does NOT: draw anything or compute the balances (core/cadre/balance.ts, plan.ts).
// Owner layer: renderer/pages/cadre. Why: ported from main (screens/cadrePlan.ts, Michael 17/11). The statuses are written like
//   the ones of the cadre card, so the ΗΚΑΙ and ΣΤΕΛΕΧΗ.xlsx see them as always.
// Covering test: test/cadre-leave-screens.test.ts.
import { useState } from 'react';
import { cadreClash, cadreStatusOf } from '../../../../shared/cadre';
import { daysTxt, leaveOverdraft } from '../../../../shared/cadreBalance';
import { monthLabel, planCode, rangeTxt } from '../../../../shared/cadrePlan';
import { rankTxt } from '../../../../shared/ranks';
import { useStore } from '../../../shared/model';
import { useToast, warnN, type ToastIn } from '../../../shared/ui';
import { apalAfter, type PlanOp, type PlanPick } from './planOps';
import { inText } from '../../../../core/lib/text';

/** The question state: the range and the kind that fall on an existing status. */
export interface PlanAsk {
  pick: PlanPick;
  kind: string;
}

/** The toast of a written status: who, what, when, and the ⚠ lines that did not stop it. */
function stateToast(
  p: PlanPick,
  label: string,
  over: { name: string; year: number; left: number }[],
  apal: number | null,
): ToastIn {
  const items = [
    ...over.map((o) => o.name + ' ' + o.year + ': θα μείνει ' + daysTxt(o.left) + ' μέρες'),
    ...(apal != null ? ['Δεν έχει αρκετές απαλλαγές: θα μείνουν ' + daysTxt(apal)] : []),
  ];
  return {
    ...(items.length ? { tone: 'warn' as const, items } : {}),
    text: rankTxt(p.c) + ' ' + p.c.last + ': ' + label + ' ' + rangeTxt(p),
  };
}

/**
 * @param ym - the shown month (YYYY-MM)
 * @param filter - the row filter id (the Excel keeps the same rows)
 */
export function usePlanWrite(ym: string, filter: string) {
  const { state, today, run, undoMark } = useStore();
  const toast = useToast();
  const lists = state.settings.lists;
  const [xl, setXl] = useState<'' | 'xl' | 'print'>('');
  const [ask, setAsk] = useState<PlanAsk | null>(null);
  // a status (an ordinary CadreAbs, `replace` when it falls on another one), «Δεν θέλει υπηρεσία», or a clear of the range
  const write = async (p: PlanPick, op: PlanOp, replace = false) => {
    const who = rankTxt(p.c) + ' ' + p.c.last;
    const when = rangeTxt(p);
    if (op.t === 'state') {
      const over = leaveOverdraft(state, p.c.id, { kind: op.kind, from: p.from, to: p.to });
      const apal = planCode(op.kind, state.settings).fam === 'apal' ? apalAfter(state, p.c, p.from, p.to, today) : null;
      if (
        !(await run({ t: 'addCadreAbs', abs: { cid: p.c.id, kind: op.kind, from: p.from, to: p.to }, replace }, false))
      )
        return;
      const st = cadreStatusOf({ id: '', cid: p.c.id, kind: op.kind, from: p.from, to: p.to }, lists);
      toast({ ...stateToast(p, inText(st.label), over, apal), actions: [undoMark()] });
    } else if (op.t === 'noduty') {
      if (await run({ t: 'setCadreNoDuty', cid: p.c.id, from: p.from, to: p.to }, false))
        toast({ text: who + ': δεν θέλει υπηρεσία ' + when, actions: [undoMark()] });
    } else if (await run({ t: 'clearCadrePlan', cid: p.c.id, from: p.from, to: p.to }, false)) {
      toast({ text: who + ': σβήστηκαν οι καταστάσεις ' + when, actions: [undoMark()] });
    }
  };
  const choose = (p: PlanPick, op: PlanOp, close: () => void) => {
    close();
    if (op.t === 'state' && cadreClash(state, { cid: p.c.id, from: p.from, to: p.to }).length)
      setAsk({ pick: p, kind: op.kind });
    else write(p, op);
  };
  const exportXl = async (print: boolean) => {
    setXl(print ? 'print' : 'xl');
    try {
      const r = await window.api.exportCadrePlan(ym, print, filter);
      if (!r.ok) toast({ tone: 'bad', title: 'Δεν βγήκε.', text: r.error });
      else if (r.warnings.length)
        toast({ tone: 'warn', title: 'Βγήκε, με ' + warnN(r.warnings.length), items: r.warnings });
      else if (!print)
        toast({
          text: 'Βγήκε ' + r.file.split(/[\\/]/).pop() + ': πρόγραμμα αδειών ' + monthLabel(ym).toLowerCase() + '.',
        });
    } finally {
      setXl('');
    }
  };
  return { xl, ask, setAsk, write, choose, exportXl };
}

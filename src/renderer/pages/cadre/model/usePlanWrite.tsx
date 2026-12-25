// What the leave plan writes and exports.
// Purpose: `usePlanWrite` writes a picked range (a status as an ordinary `CadreAbs`, «Δεν θέλει υπηρεσία», or a clear), asks
//   first when the range falls on an existing status (`ask`), and exports the month to Excel or to the print preview.
// Does NOT: draw anything or compute the balances (core/cadre/balance.ts, plan.ts).
// Owner layer: renderer/pages/cadre. Why: ported from main (screens/cadrePlan.ts, Michael 17/11). The statuses are written like
//   the ones of the cadre card, so the ΗΚΑΙ and ΣΤΕΛΕΧΗ.xlsx see them as always.
// Covering test: test/cadre-leave-screens.test.ts.
import { useState } from 'react';
import { cadreDutiesIn, type CadreDutyIn } from '../../../../core/cadre/dutyIn';
import { findFill } from '../../../features/cadre-edit';
import { proposedCadreFree } from '../../../../core/cadre/leaveDays';
import { cadreLeaveNotes } from '../../../../core/cadre/leaveNotes';
import { leavePaidText } from '../../../../core/cadre/leavePaid';
import { cadreClash, cadreStatusOf } from '../../../../shared/cadre';
import { daysTxt, leaveOverdraft } from '../../../../shared/cadreBalance';
import { monthLabel, planCode, rangeTxt } from '../../../../shared/cadrePlan';
import { rankTxt } from '../../../../shared/ranks';
import { useNav, useStore } from '../../../shared/model';
import { useToast, warnN, type ToastIn } from '../../../shared/ui';
import { apalAfter, askedDuties, type PlanOp, type PlanPick } from './planOps';
import { inText } from '../../../../core/lib/text';
import { fileWhere, folderAction } from '../../../shared/lib/folderTail';

/** The question state: the range and the kind that fall on an existing status. */
export interface PlanAsk {
  pick: PlanPick;
  kind: string;
}

/** The question state: the range, the op and the duties he would keep inside it («Βγάλ' τον από αυτές»). */
export interface PlanFreeAsk {
  pick: PlanPick;
  op: PlanOp;
  replace: boolean;
  list: CadreDutyIn[];
}

/** The toast of a written status: who, what, when, and the ⚠ lines that did not stop it. */
function stateToast(
  p: PlanPick,
  label: string,
  over: { name: string; year: number; left: number }[],
  apal: number | null,
  notes: string[],
  paid: string | null,
): ToastIn {
  const items = [
    ...over.map((o) => o.name + ' ' + o.year + ': θα μείνει ' + daysTxt(o.left) + ' μέρες'),
    ...(apal != null ? ['Δεν έχει αρκετές απαλλαγές: θα μείνουν ' + daysTxt(apal)] : []),
    ...notes,
  ];
  return {
    ...(items.length ? { tone: 'warn' as const, items } : {}),
    text: rankTxt(p.c) + ' ' + p.c.last + ': ' + label + ' ' + rangeTxt(p) + (paid ? '. ' + paid : ''),
  };
}

/**
 * @param ym - the shown month (YYYY-MM)
 * @param filter - the row filter id (the Excel keeps the same rows)
 */
export function usePlanWrite(ym: string, filter: string) {
  const { state, today, run, undoMark } = useStore();
  const toast = useToast();
  const nav = useNav();
  const lists = state.settings.lists;
  const [xl, setXl] = useState<'' | 'xl' | 'print'>('');
  const [ask, setAsk] = useState<PlanAsk | null>(null);
  const [freeAsk, setFreeAsk] = useState<PlanFreeAsk | null>(null);
  // a status (an ordinary CadreAbs, `replace` when it falls on another one), «Δεν θέλει υπηρεσία», or a clear of the range
  const write = async (p: PlanPick, op: PlanOp, replace = false, free?: CadreDutyIn[]) => {
    const who = rankTxt(p.c) + ' ' + p.c.last;
    const when = rangeTxt(p);
    if (op.t === 'state') {
      // the grid has no window: the non-working days at the two ends are free by themselves
      const off = proposedCadreFree(state.settings, op.kind, p.from, p.to);
      const cand = { kind: op.kind, from: p.from, to: p.to, ...(off ? { free: off } : {}) };
      const over = leaveOverdraft(state, p.c.id, cand);
      const notes = cadreLeaveNotes(state, p.c.id, cand);
      const apal = planCode(op.kind, state.settings).fam === 'apal' ? apalAfter(state, p.c, p.from, p.to, today) : null;
      const paid = leavePaidText(state, p.c.id, cand);
      const abs = { cid: p.c.id, ...cand };
      if (!(await run({ t: 'addCadreAbs', abs, replace, ...(free ? { free: true } : {}) }, false))) return;
      const st = cadreStatusOf({ id: '', cid: p.c.id, kind: op.kind, from: p.from, to: p.to }, lists);
      toast({
        ...stateToast(p, inText(st.label), over, apal, notes, paid),
        actions: [...(free?.length ? [findFill(free[0], nav)] : []), undoMark()],
      });
    } else if (op.t === 'noduty') {
      if (await run({ t: 'setCadreNoDuty', cid: p.c.id, from: p.from, to: p.to }, false))
        toast({ text: who + ': δεν θέλει υπηρεσία ' + when, actions: [undoMark()] });
    } else if (await run({ t: 'clearCadrePlan', cid: p.c.id, from: p.from, to: p.to }, false)) {
      toast({ text: who + ': σβήστηκαν οι καταστάσεις ' + when, actions: [undoMark()] });
    }
  };
  // the duties of the member inside the range (from today on): asks whether they come out, otherwise writes at once
  const proceed = (p: PlanPick, op: PlanOp, replace: boolean) => {
    const list = op.t === 'state' ? cadreDutiesIn(state, p.c.id, op.kind, p.from, p.to, today) : [];
    // duties of a closed function are not asked about: he leaves them, as «Βγάλ' τον από αυτές»
    const asked = askedDuties(state.settings, list);
    if (asked.length) setFreeAsk({ pick: p, op, replace, list: asked });
    else write(p, op, replace, list.length ? [] : undefined);
  };
  const choose = (p: PlanPick, op: PlanOp, close: () => void) => {
    close();
    if (op.t === 'state' && cadreClash(state, { cid: p.c.id, from: p.from, to: p.to }).length)
      setAsk({ pick: p, kind: op.kind });
    else proceed(p, op, false);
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
          text: 'Βγήκε ' + fileWhere(r.file) + ': πρόγραμμα αδειών ' + monthLabel(ym).toLowerCase() + '.',
          actions: [folderAction()],
        });
    } finally {
      setXl('');
    }
  };
  return { xl, ask, setAsk, freeAsk, setFreeAsk, write, proceed, choose, exportXl };
}

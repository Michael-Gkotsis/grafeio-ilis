// The plain types and rules of «Στελέχη › Πρόγραμμα αδειών».
// Purpose: `PlanPick` (a member and a range of days), `PlanOp` (what the menu can do with it), `FAM_NAME` (the legend names),
//   `apalAfter` (the exemptions that would be left after a new «Απαλλαγή», when below 0) and `askedDuties`.
// Does NOT: draw or write anything (ui/ and usePlanWrite.tsx do).
// Owner layer: renderer/pages/cadre. Why: ported from main (screens/cadrePlan.ts, Michael 17/11).
// Covering tests: test/cadre-plan.test.ts, test/closed-cards.test.ts.
import { apalLeft } from '../../../../shared/cadreBalance';
import type { PlanFam } from '../../../../shared/cadrePlan';
import type { ISODate } from '../../../../shared/dates';
import type { AppState, Cadre, Settings } from '../../../../shared/domain';
import type { CadreDutyIn } from '../../../../core/cadre/dutyIn';
import { fnShown } from '../../../shared/lib/functions';

/** A member and a range of days (ISODate, `from <= to`). */
export interface PlanPick {
  c: Cadre;
  from: ISODate;
  to: ISODate;
}

/** What the menu does with a range: write a status, write «Δεν θέλει υπηρεσία», or clear the range. */
export type PlanOp = { t: 'state'; kind: string } | { t: 'noduty' } | { t: 'clear' };

/** The legend names of the colour families. */
export const FAM_NAME: Record<PlanFam, string> = {
  ka: 'Κανονική άδεια',
  amd: 'Άδεια μικρής διάρκειας',
  leave: 'Άλλη άδεια με υπόλοιπο',
  apal: 'Απαλλαγή',
  other: 'Άλλη κατάσταση',
};

/**
 * The exemptions left after the member takes «Απαλλαγή» on these days (as in the «Κατάσταση» dialog).
 * @returns the balance when it is below 0, else `null`
 */
export function apalAfter(s: AppState, c: Cadre, from: ISODate, to: ISODate, today: ISODate): number | null {
  const rest = s.cadreAbs.filter((a) => !(a.cid === c.id && a.from <= to && from <= a.to));
  const left = apalLeft(
    { ...s, cadreAbs: [...rest, { id: '', cid: c.id, kind: 'apal', from, to }] },
    c,
    Number(to.slice(0, 4)),
    today,
  );
  return left < 0 ? left : null;
}

/** The duties inside the range the user is asked about: those of a closed function are taken out without a question. */
export const askedDuties = (st: Pick<Settings, 'hide'>, list: CadreDutyIn[]): CadreDutyIn[] =>
  list.filter((x) => fnShown(st, x.kind === 'duty' ? 'cadre.duty' : 'guard'));

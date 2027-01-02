// The words of the orders in «Ανταλλαγή» (L3.5b): the cell «Εντολές» of an office below and the rows of its dialog. Pure.
//
// Purpose: `orderCell` (— / N περιμένουν / ✓ έγιναν / ⚠ N δεν έγινε), `orderRows` (time, text, why, state; newest first),
//   `doneOfAll` (the ids every child confirmed, which `cancelOrder` needs to prune).
// Does NOT: send or take back an order (the commands do), or know about versions of the app below (it is not known: see the PR note).
// Owner layer: renderer/pages/exchange. Covering test: test/levels-orders-ui.test.ts.
import { dm } from '../../../../core/lib/dates';
import { articleOf, officeWords, pendingFor, type ChildOffice, type Order, type OrgFile, type Tiered } from '../../../../core/org';
import type { UnitKind } from '../../../../core/model/settings';
import type { CommonPayload } from '../../../../core/org/common';
import type { ExCell } from './cells';

/** One row of the dialog «Εντολές για «…»». */
export interface OrderRow {
  id: string;
  /** «16/12 09:30». */
  at: string;
  text: string;
  why?: string;
  state: 'wait' | 'done' | 'bad';
  /** «Περιμένει» / «Έγινε» / «Δεν έγινε: αιτία». */
  stateText: string;
}

const stamp = (at: string): string => dm(at.slice(0, 10)) + ' ' + at.slice(11, 16);
const badIds = (c: ChildOffice): Map<string, string> => new Map((c.ordersBad ?? []).map((b) => [b.id, b.why]));

/** An older app ignores own fields: when ONLY fields went, its refusal («nothing came») is said as what it is. */
function badWhy(o: Order, why: string): string {
  const { t, fields, holidays, holidaysOff, holidaysYearly, lists, rules } = o.cmd as { t: string } & CommonPayload;
  const onlyFields = t === 'takeCommon' && !!fields && !(holidays || holidaysOff || holidaysYearly || lists || rules);
  if (onlyFields && why === 'Δεν ήρθαν κοινές ρυθμίσεις.')
    return 'το γραφείο έχει παλιά έκδοση της εφαρμογής και δεν παίρνει δικά μου πεδία';
  return why;
}

/** The orders to `child`, newest first, with their state. */
export function orderRows(orders: readonly Order[] | undefined, child: ChildOffice): OrderRow[] {
  const done = new Set(child.ordersDone ?? []);
  const bad = badIds(child);
  return (orders ?? [])
    .filter((o) => o.to === child.id)
    .map((o, i) => ({ o, i }))
    .sort((a, b) => b.o.at.localeCompare(a.o.at) || b.i - a.i)
    .map(({ o }): OrderRow => {
      const row = { id: o.id, at: stamp(o.at), text: o.text, ...(o.why && { why: o.why }) };
      if (!done.has(o.id)) return { ...row, state: 'wait', stateText: 'Περιμένει' };
      if (bad.has(o.id)) {
        const why = badWhy(o, bad.get(o.id) ?? '');
        return { ...row, state: 'bad', stateText: 'Δεν έγινε' + (why ? ': ' + why : '') };
      }
      return { ...row, state: 'done', stateText: 'Έγινε' };
    });
}

/** The cell: «—» with no orders, «2 περιμένουν», «✓ έγιναν», and «⚠ 1 δεν έγινε» in a chip when one failed. */
export function orderCell(orders: readonly Order[] | undefined, child: ChildOffice): ExCell {
  const rows = orderRows(orders, child);
  if (!rows.length) return { main: '—' };
  const wait = pendingFor(orders ?? [], child.id, child.ordersDone ?? []).length;
  const bad = rows.filter((r) => r.state === 'bad').length;
  const badChip = bad
    ? { tone: 'warn' as const, text: bad === 1 ? '⚠ 1 δεν έγινε' : `⚠ ${bad} δεν έγιναν` }
    : undefined;
  if (wait) return { main: wait === 1 ? '1 περιμένει' : `${wait} περιμένουν`, ...(badChip && { chip: badChip }) };
  return { chip: badChip ?? { tone: 'ok', text: '✓ έγιναν' } };
}

/** The ids every office below confirmed: `cancelOrder` prunes with them, as main does for `sendOrder`. */
export const doneOfAll = (org: OrgFile): string[] => org.children.flatMap((c) => c.ordersDone ?? []);

/** The note under «Πάρε πίσω»: the order may have been taken already by the office below (`child`, of unit kind `kinds`). */
export const cancelNote = (child: Tiered, kinds: readonly UnitKind[] = []): string => {
  const w = officeWords([child], kinds);
  return 'Αν ' + articleOf(w.gender) + ' ' + w.one + ' την πήρε ήδη, έχει γίνει εκεί.';
};

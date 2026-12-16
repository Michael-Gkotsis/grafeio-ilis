// The words and rows of «Από <γραφείο>» on «Σήμερα» (L3.5b): pure.
//
// Purpose: `ordersInRows` (the lines of `state.ordersIn` not closed yet, one group per office above, newest first, at most
//   `SHOWN`), `lineText` («✓ …» / «⚠ Δεν έγινε: … (αιτία)»), `cardTitle`, `moreText`, `jobTitle`.
// Does NOT: draw (ui/OrdersInCard.tsx) or change data (the command `seenOrders` is in core/commands/handlers/orders.ts).
// Owner layer: renderer/widgets/orders-in.
// Covering test: test/levels-orders-ui.test.ts.
import type { OrderDone } from '../../../../core/org/orders';

/** The most lines one card shows. */
export const SHOWN = 8;
/** The id of the card, so the job can scroll to it. */
export const CARD_ID = 'today-orders-in';

/** The lines of one office above that are not closed. `lines` = the newest `SHOWN`; `more` = the ones left out. */
export interface OrdersGroup {
  from: string;
  fromName: string;
  lines: OrderDone[];
  more: number;
  /** Every open line of this office (the job counts them). */
  open: OrderDone[];
}

/** The groups, the office with the newest line first. Lines that were closed (`seen`) are not here. */
export function ordersInRows(state: { ordersIn?: readonly OrderDone[] }): OrdersGroup[] {
  const open = (state.ordersIn ?? []).filter((d) => !d.seen);
  const byFrom = new Map<string, OrderDone[]>();
  for (const d of open) byFrom.set(d.from, [...(byFrom.get(d.from) ?? []), d]);
  return [...byFrom.values()]
    .map((list) => {
      const sorted = [...list].sort((a, b) => b.at.localeCompare(a.at));
      return {
        from: sorted[0].from,
        fromName: sorted[0].fromName,
        lines: sorted.slice(0, SHOWN),
        more: Math.max(0, sorted.length - SHOWN),
        open: sorted,
      };
    })
    .sort((a, b) => b.open[0].at.localeCompare(a.open[0].at));
}

/** «✓ Αργία 30/12» or «⚠ Δεν έγινε: Αργία 30/12 (Δεν βρέθηκε)». */
export const lineText = (d: OrderDone): string =>
  d.ok ? '✓ ' + d.text : `⚠ Δεν έγινε: ${d.text}${d.why ? ' (' + d.why + ')' : ''}`;

/** «Από 1η Μονάδα». */
export const cardTitle = (g: OrdersGroup): string => 'Από ' + g.fromName;

/** «και 3 ακόμα». */
export const moreText = (n: number): string => `και ${n} ακόμα`;

/** The job: «Ήρθαν 3 αλλαγές από τη Μονάδα · 1 δεν έγινε». */
export function jobTitle(g: OrdersGroup): string {
  const bad = g.open.filter((d) => !d.ok).length;
  const ok = g.open.length - bad;
  const failed = bad === 1 ? '1 δεν έγινε' : bad + ' δεν έγιναν';
  if (!ok) return `Από ${g.fromName}: ${failed}`;
  const head = ok === 1 ? 'Ήρθε 1 αλλαγή' : `Ήρθαν ${ok} αλλαγές`;
  return `${head} από ${g.fromName}` + (bad ? ' · ' + failed : '');
}

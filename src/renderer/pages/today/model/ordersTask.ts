// The «Σήμερα» job «Ήρθαν 3 αλλαγές από τη Μονάδα» (L3.5b).
//
// Purpose: `ordersTask` gives one job for each office above that has open lines in `ordersIn`; its button scrolls to the card.
// Does NOT: close the lines (widgets/orders-in) or show a job in a read-only office (the caller passes no groups).
// Owner layer: renderer/pages/today. Covering test: test/levels-orders-ui.test.ts.
import { CARD_ID, jobTitle, type OrdersGroup } from '../../../widgets/orders-in';
import type { TodayTask } from './view';

/** The jobs for the groups of `ordersInRows`; none when there are none. */
export function ordersTask(groups: readonly OrdersGroup[], open: () => void = scrollToCard): TodayTask[] {
  return groups.map((g) => ({
    key: 'orders-' + g.from,
    kind: 'offices',
    title: jobTitle(g),
    sub: "Το γραφείο από πάνω έκανε αλλαγές στα δικά σου στοιχεία· δες τι έγινε και κλείσ' το",
    btn: 'Δες τες',
    fn: open,
  }));
}

/** Scrolls to the card; the card is on the same page. */
function scrollToCard(): void {
  document.getElementById(CARD_ID)?.scrollIntoView?.({ block: 'center' });
}

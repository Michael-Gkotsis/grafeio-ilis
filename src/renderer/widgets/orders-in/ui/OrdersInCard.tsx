// The card «Από <γραφείο>» of «Σήμερα» (L3.5b): what the office above ordered and what happened.
// Purpose: `OrdersInCard` draws one card for each office above with open lines; «Κλείσε» runs `seenOrders` for the lines shown.
// Does NOT: undo or redo an order, or draw in a read-only office (`<Writable>`).
// Owner layer: renderer/widgets/orders-in.
// Covering test: test/levels-orders-ui.test.ts.
import { useStore, Writable } from '../../../shared/model';
import { Button, Card } from '../../../shared/ui';
import { CARD_ID, cardTitle, lineText, moreText, ordersInRows } from '../model/view';

/** The cards; nothing with no open line. */
export function OrdersInCard() {
  const { state, run } = useStore();
  const groups = ordersInRows(state);
  if (!groups.length) return null;
  return (
    <Writable>
      <div id={CARD_ID}>
        {groups.map((g) => (
          <Card key={g.from} title={cardTitle(g)}>
            <ul className="tasks">
              {g.lines.map((d) => (
                <li key={d.id}>
                  <div>
                    <b>{lineText(d)}</b>
                  </div>
                </li>
              ))}
              {g.more > 0 && (
                <li>
                  <small>{moreText(g.more)}</small>
                </li>
              )}
            </ul>
            <Button
              variant="outline"
              onClick={() => void run({ t: 'seenOrders', ids: g.lines.map((d) => d.id) }, false)}
            >
              Κλείσε
            </Button>
          </Card>
        ))}
      </div>
    </Writable>
  );
}

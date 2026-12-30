// The dialog «Εντολές για «<γραφείο>»» of «Ανταλλαγή» (L3.5b): the orders to one office below and their state.
// Purpose: `OrdersDialog` lists the rows (`orderRows`); a waiting order has «Πάρε πίσω» (`cancelOrder`, in `<Writable>`).
// Does NOT: make an order (`orgOrder`), or know the version of the app below.
// Owner layer: renderer/pages/exchange. Covering test: test/levels-orders-ui.test.ts.
import type { ChildOffice, OrgFile } from '../../../../core/org';
import { useOfficeKinds, useStore, Writable } from '../../../shared/model';
import { Badge, Button, Dialog } from '../../../shared/ui';
import { cancelNote, doneOfAll, orderRows } from '../model/orders';

/** The dialog; `org` gives the ids the offices confirmed (the command prunes with them). */
export function OrdersDialog({ child, org, onClose }: { child: ChildOffice; org: OrgFile; onClose: () => void }) {
  const { state, run } = useStore();
  const kinds = useOfficeKinds([child]);
  const rows = orderRows(state.ordersOut, child);
  const waiting = rows.some((r) => r.state === 'wait');
  return (
    <Dialog
      title={'Εντολές για «' + (child.name || 'γραφείο') + '»'}
      onClose={onClose}
      footer={
        <Button variant="outline" onClick={onClose}>
          Κλείσε
        </Button>
      }
    >
      {!rows.length && <p>Δεν έχεις στείλει εντολές.</p>}
      <ul className="tasks">
        {rows.map((r) => (
          <li key={r.id}>
            <div>
              <b>{r.at + ' · ' + r.text}</b>
              {r.why && <small>{'Γιατί: ' + r.why}</small>}
              <Badge tone={r.state === 'done' ? 'ok' : r.state === 'bad' ? 'warn' : 'info'}>{r.stateText}</Badge>
            </div>
            {r.state === 'wait' && (
              <Writable>
                <Button
                  variant="outline"
                  onClick={() => void run({ t: 'cancelOrder', id: r.id, done: doneOfAll(org) }, false)}
                >
                  Πάρε πίσω
                </Button>
              </Writable>
            )}
          </li>
        ))}
      </ul>
      {waiting && <small className="field__help">{cancelNote(child, kinds)}</small>}
    </Dialog>
  );
}

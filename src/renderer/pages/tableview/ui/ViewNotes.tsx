// What the page says about a view with columns that do not exist here.
//
// Purpose: `GoneLine` (the table opens without them), `Blocked` (a filter needs one: no table until it is taken out).
// Does NOT: find the columns (model/savedViews.ts).
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-views-screen.test.ts.
import { Button } from '../../../shared/ui';
import { blockedWords } from '../model/savedViews';
import type { TableviewModel } from '../model/useTableview';

/** «Η στήλη «…» δεν υπάρχει πια». */
export const GoneLine = ({ text }: { text: string }) =>
  text ? (
    <p className="tv__gone" role="status">
      {text}
    </p>
  ) : null;

/** In the place of the table. */
export const Blocked = ({ m }: { m: TableviewModel }) => (
  <div className="tv__box tv__empty" role="alert">
    <p>{blockedWords(m.blocked, m.view.saved?.names)}</p>
    <Button variant="outline" onClick={() => m.open({ k: 'setup', tab: 'filters' })}>
      Φίλτρα
    </Button>
  </div>
);

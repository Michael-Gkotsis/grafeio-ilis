// «Μεταξύ γραφείων» in «Κινήσεις» (L3.7): one line for each move of a soldier between two offices below.
// Purpose: `OfficeMoves` reads `ordersOut` of the own state and the offices below, and draws the rows of `officeMoveRows`.
// Does NOT: send or take back an order («Ανταλλαγή» does), and draws nothing in the view of an office below or with no offices.
// Owner layer: renderer/widgets/moves-list. Covering test: test/levels-office-move-ui.test.ts.
import { useOrg, useScope, useStore } from '../../../shared/model';
import { OFFICES_TITLE, officeMoveLine, officeMoveRows } from '../model/offices';

/** The block, or nothing. */
export function OfficeMoves() {
  const { state } = useStore();
  const { org } = useOrg();
  const { office, all } = useScope();
  if (office || all || !org?.children.length) return null;
  const rows = officeMoveRows(state.ordersOut, org.children);
  if (!rows.length) return null;
  return (
    <div className="ui-card">
      <h3>{OFFICES_TITLE}</h3>
      <ul className="rec">
        {rows.map((r) => (
          <li key={r.key} data-state={r.state}>
            {officeMoveLine(r)}
          </li>
        ))}
      </ul>
    </div>
  );
}

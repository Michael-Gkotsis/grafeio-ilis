// «Ποιοι είναι»: the people behind the number the user pressed, with their count.
//
// Purpose: `WhoList` draws rank and name of every person of the cell (from `state`, by the `who` keys) and «Κλείσε».
// Does NOT: ask the worker for the people (they come with the answer) or open a person's card.
// Owner layer: renderer/pages/analyses. Why: a number must lead back to its people; a source that has no people (the
//   ΗΚΑΙ numbers of a day) says so in words instead of showing an empty list.
// Covering test: test/analyses-screen.test.ts.
import type { Query, Table } from '../../../../core/analytics/types';
import { Button, Card } from '../../../shared/ui';
import { useStore } from '../../../shared/model';
import { cellTitle, whoKeysOf, whoRows, type Cell } from '../model/view';

/** The list for `cell` of table `t`. */
export function WhoList({ q, t, cell, onClose }: { q: Query; t: Table; cell: Cell; onClose: () => void }) {
  const { state } = useStore();
  const rows = whoRows(state, whoKeysOf(t, cell));
  return (
    <Card title={'Ποιοι είναι: ' + cellTitle(q, t, cell) + ' (' + rows.length + ')'}>
      {rows.length === 0 ? (
        <p className="an__note">Πίσω από αυτόν τον αριθμό δεν υπάρχουν άτομα.</p>
      ) : (
        <ul className="an__who" aria-label="Ποιοι είναι">
          {rows.map((r) => (
            <li key={r.key}>
              <span className="an__who-rank">{r.rank}</span> {r.name}
            </li>
          ))}
        </ul>
      )}
      <Button variant="outline" size="sm" onClick={onClose}>
        Κλείσε
      </Button>
    </Card>
  );
}

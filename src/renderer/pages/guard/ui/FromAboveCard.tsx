// The card «Από τη Μονάδα · N» of the «Θέσεις» tab: the duties the unit above put on soldiers of this company that day.
//
// Purpose: a read-only list (rank + short name, the line of `aboveText`) and one note.
// Does NOT: have a button (the unit changes these seats), place anybody or touch the duty log.
// Owner layer: renderer/pages/guard. Look in fromAbove.css (block `fromabove`).
// Why: a unit seat counts in the totals, the rest and the holidays of the company, so the clerk must see where it comes from.
// Covering test: test/levels-from-above-ui.test.ts.
import { aboveText, fromFar } from '../../../../core/duty/fromAbove';
import type { SeatlessDuty } from '../../../../core/model/records';
import type { Person } from '../../../../core/model/person';
import { tierRow } from '../../../../core/org';
import { rkShort } from '../../../entities/person';
import { useOrg } from '../../../shared/model';

/** Props: the duties from above of the shown day and the soldiers by id. Draws nothing when the list is empty. */
export interface FromAboveCardProps {
  above: readonly SeatlessDuty[];
  pm: ReadonlyMap<number, Person>;
}

/** The card, or nothing on a day with no duty from above (the screen tree stays as it was). */
export function FromAboveCard({ above, pm }: FromAboveCardProps) {
  const parent = useOrg().org?.parent;
  if (!above.length) return null;
  const row = tierRow(parent ?? 40);
  // L5.6: a seat of an office further up: the line of each seat names that office
  const far = fromFar(above);
  const from = far ? 'γραφεία πάνω από εσένα' : row.acc;
  const who = far ? 'βάζουν γραφεία πάνω από εσένα (κάθε γραμμή λέει ποιο)' : 'βάζει ' + row.the;
  return (
    <section className="ui-card fromabove" aria-label={'Από ' + from}>
      <h2 className="minihd">{'Από ' + from + ' · '}{above.length}</h2>
      <p className="fromabove__note">{'Τις θέσεις αυτές τις ' + who + '. Μετρούν στα σύνολα, στην ανάπαυση και στις αργίες.'}</p>
      <ul className="hist">
        {above.map((e) => (
          <li key={e.pid + e.kind + (e.l ?? '') + (e.h ?? '')} className="fromabove__row">
            <span>{pm.get(e.pid) ? rkShort(pm.get(e.pid)!) : '?'}</span>{' '}
            <span className="fromabove__text">{aboveText(e)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

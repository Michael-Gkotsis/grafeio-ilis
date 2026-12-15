// The place of «Υπηρεσίες στελεχών» in Ρυθμίσεις (PR 2.35): one line that opens the new place.
// Purpose: `CadreDutyMoved` tells where the settings of the cadre duties are now (Στελέχη › Υπηρεσίες) and links there.
// Does NOT: hold any setting (the feature `cadre-duty-set` draws them inside the page Στελέχη).
// Owner layer: renderer/pages/settings. Why: Michael 12/12 (M-18 M-22 M-23): the cadre duty settings live next to the month
//   grid; the old tab and its search entries stay so nobody gets lost.
// Covering test: test/pr235-groups-board.test.ts.
import { GoLink } from '../../../../shared/ui';

/** The one line. */
export function CadreDutyMoved() {
  return (
    <div className="stack" data-cadre-duty-moved="">
      <p className="note" style={{ margin: 0 }}>
        Οι υπηρεσίες στελεχών είναι στη σελίδα{' '}
        <GoLink view="cadre" params={{ cview: 'duty', cpart: 'groups' }}>
          Στελέχη › Υπηρεσίες
        </GoLink>
        .
      </p>
    </div>
  );
}

// The waiting, failed and empty states.
//
// Purpose: `Skeleton` (first answer), `ErrorBand` («Ξαναδοκίμασε»), `NoSoldiers`, `NoTables` (all closed).
// Does NOT: ask anything.
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-screen.test.ts.
import { useNav, Writable } from '../../../shared/model';
import { Button } from '../../../shared/ui';

const LINES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const COLS = ['a', 'b', 'c', 'd', 'e', 'f'];

/** A table of grey bars while the first answer is not there. */
export const Skeleton = () => (
  <div className="tv__box tv__skel" aria-busy="true" role="status" aria-label="Ο πίνακας φτιάχνεται">
    {LINES.map((line) => (
      <div key={line} className="tv__skel-row">
        {COLS.map((col) => (
          <span key={col} className="tv__bar-grey" />
        ))}
      </div>
    ))}
  </div>
);

/** `at` = the time of the numbers still shown, '' when there are none. */
export const ErrorBand = ({ at, error, retry }: { at: string; error: string; retry: () => void }) => (
  <div className="tv__alert" role="alert">
    <p>
      <b>Ο πίνακας δεν ανανεώθηκε.</b> {at ? 'Βλέπεις τα στοιχεία όπως ήταν στις ' + at : error}
    </p>
    <Button variant="outline" size="sm" onClick={retry}>
      Ξαναδοκίμασε
    </Button>
  </div>
);

/** A unit with no soldiers. */
export function NoSoldiers() {
  const nav = useNav();
  return (
    <div className="tv__box tv__empty">
      <h2>Δεν υπάρχει ακόμα κανένας στρατιώτης</h2>
      <Writable>
        <Button variant="outline" onClick={() => nav.go('templates', { tab: 'import' })}>
          Φέρε τους στρατιώτες από Excel…
        </Button>
      </Writable>
    </div>
  );
}

/** No open function has anything for a table: no bar, only this. */
export const NoTables = () => (
  <div className="tv">
    <div className="tv__box tv__empty">
      <h2>Καμία ανοιχτή λειτουργία δεν έχει στοιχεία για πίνακα.</h2>
    </div>
  </div>
);

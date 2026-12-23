// The empty state of the «Στελέχη» list: no members yet, or none that fits the search and the filter.
// Purpose: `CadreEmpty`; with no members at all it shows the two ways in, in the middle (PR 2.28, M-19).
// Does NOT: import anything itself (`bring` and `onNew` come from the screen) or hold state.
// Owner layer: renderer/pages/cadre. Why: the screen function had grown over its 150-line limit.
// Covering test: test/pr228-screens.test.ts, test/levels-17-readonly.test.ts.
import { HK } from '../../../../shared/unit';
import { useStore } from '../../../shared/model';
import { Button } from '../../../shared/ui';
import { Writable } from '../../../shared/model';
import { cadreShows } from '../model/cadreShows';

/** Props of `CadreEmpty`. */
export interface CadreEmptyProps {
  /** True when the unit has no cadre member at all (else the filter hides them all). */
  none: boolean;
  clear: () => void;
  /** «Φέρε τα στελέχη από Excel…». */
  bring: () => void;
  /** «+ Νέο στέλεχος». */
  onNew: () => void;
}

/** The card shown instead of the table when there are no rows. */
export function CadreEmpty({ none, clear, bring, onNew }: CadreEmptyProps) {
  const { hkai } = cadreShows(useStore().state.settings);
  return (
    <div className="ui-card empty">
      {none ? (
        <div className="cadre-empty">
          <p>
            Δεν έχουν μπει στελέχη.
            {hkai
              ? ' Αν δεν τα περάσεις, η ' + HK() + ' παίρνει τους αριθμούς ανά βαθμό που γράφεις στην οθόνη της.'
              : ''}
          </p>
          <Writable>
            <div className="cadre-empty__acts">
              <Button onClick={bring}>Φέρε τα στελέχη από Excel…</Button>
              <Button variant="outline" onClick={onNew}>
                + Νέο στέλεχος
              </Button>
            </div>
          </Writable>
        </div>
      ) : (
        <>
          Κανείς δεν ταιριάζει.{' '}
          <Button variant="link" onClick={clear}>
            Καθάρισε αναζήτηση και φίλτρα
          </Button>
        </>
      )}
    </div>
  );
}

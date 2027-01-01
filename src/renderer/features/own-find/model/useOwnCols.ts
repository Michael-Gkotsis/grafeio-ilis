// The own columns of a list on this PC.
//
// Purpose: `useOwnCols` = the visible fields of one side, the ones shown as columns (pref `ownCols`, at most 3) and the change.
// Does NOT: write the data (the choice is a pref of this PC) or draw.
// Owner layer: renderer/features/own-find. Why: Στρατιώτες and Στελέχη read it the same way.
// Covering test: test/own-fields-find-ui.test.ts.
import { useMemo } from 'react';
import { fieldsFor } from '../../../../core/people/ownFields';
import { ownColsOf, withOwnCols } from '../../../shared/lib/ownColPrefs';
import { usePrefs } from '../../../shared/lib/prefs';
import { useStore } from '../../../shared/model';

export function useOwnCols(who: 'p' | 'c') {
  const { state } = useStore();
  const { prefs, set } = usePrefs();
  const fields = useMemo(() => fieldsFor(state, who), [state.ownFields, who]);
  const cols = useMemo(() => {
    const ids = ownColsOf(
      prefs.ownCols,
      who,
      fields.map((f) => f.id),
    );
    return fields.filter((f) => ids.includes(f.id));
  }, [fields, prefs.ownCols, who]);
  const choose = (ids: string[]) =>
    set(
      'ownCols',
      withOwnCols(
        prefs.ownCols,
        who,
        ids,
        fields.map((f) => f.id),
      ),
    );
  return { fields, cols, choose };
}

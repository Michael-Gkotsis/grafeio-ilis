// What the cards and the window of «Σήμερα» share: the views of this office and why one cannot be asked.
//
// Purpose: `useToday()`.
// Does NOT: ask numbers.
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-today-screen.test.ts.
import { useOrg, useStore } from '../../../../shared/model';
import { blockedWords, missingFilters, type PageView } from '../../model/savedViews';
import { useViews } from '../../model/useViews';

/** The views and the rule of a view that cannot be asked. */
export function useToday() {
  const { state } = useStore();
  const { org } = useOrg();
  const hasOffices = (org?.children.length ?? 0) > 0;
  const views = useViews(hasOffices);
  const problemOf = (view: PageView): string => {
    const ids = missingFilters(state, view.def);
    return ids.length ? blockedWords(ids, view.saved?.names) : '';
  };
  return { views, hasOffices, problemOf };
}

// The page with no view to open: the title, one sentence and «Φτιάξε την πρώτη σου προβολή».
//
// Purpose: `NoView`.
// Does NOT: ask for a table; there is none.
// Owner layer: renderer/pages/tableview.
// Why: the app offers no ready view (@decision Michael). The title opens the switch when it has views that do not open by
//   themselves (of the office looked at, or written by a newer version).
// Covering test: test/tableview-no-view.test.ts.
import { useState } from 'react';
import { useNav, useReadOnly } from '../../../shared/model';
import { Button } from '../../../shared/ui';
import { useSwitchOpen } from '../model/useTableview';
import { useListActions } from '../model/useViewActions';
import type { Views } from '../model/useViews';
import { ListAsks, type ListAsk } from './ListAsks';
import { useFill } from './useFill';
import { ViewTitle } from './ViewTitle';

/** The empty page. */
export function NoView({ views, hasOffices }: { views: Views; hasOffices: boolean }) {
  const nav = useNav();
  const readOnly = useReadOnly();
  const root = useFill();
  const [ask, setAsk] = useState<ListAsk | null>(null);
  const [switching, setSwitching] = useSwitchOpen();
  const show = (id: string) => {
    setSwitching(false);
    nav.set({ tvw: id, tvp: undefined });
  };
  const actions = useListActions({ views, hasOffices, allShown: false, show });
  return (
    <div className="tv" ref={root}>
      <header className="tv__head">
        {views.list.length ? (
          <ViewTitle
            title="Αναλύσεις"
            views={views}
            open=""
            switching={switching}
            setSwitching={setSwitching}
            actions={actions}
            onPick={show}
            onFirst={views.setFirst}
            onAsk={setAsk}
          />
        ) : (
          <h1 className="tv__title">Αναλύσεις</h1>
        )}
      </header>
      <div className="tv__box tv__empty">
        <h2>Δεν υπάρχει ακόμα καμία προβολή.</h2>
        {!readOnly && <Button onClick={() => setAsk({ k: 'new' })}>Φτιάξε την πρώτη σου προβολή</Button>}
      </div>
      {ask && (
        <ListAsks
          ask={ask}
          views={views}
          actions={actions}
          hasOffices={hasOffices}
          allOffices={false}
          close={() => setAsk(null)}
        />
      )}
    </div>
  );
}

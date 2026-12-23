// The head of the page: the view name (it opens the view switch), the changed table with its buttons and the moment of the
// numbers.
//
// Purpose: `Head` and the windows the switch asks for.
// Does NOT: hold the state of the switch (model/useTableview.ts) or send commands (model/useViewActions.ts).
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-screen.test.ts, test/tableview-views-screen.test.ts.
import { useState } from 'react';
import { staysHome } from '../../../../core/tableview';
import { Button } from '../../../shared/ui';
import { useViewActions, type ViewActions } from '../model/useViewActions';
import type { TableviewModel } from '../model/useTableview';
import { ListAsks, type ListAsk } from './ListAsks';
import { NameDialog } from './ViewDialogs';
import { ViewTitle } from './ViewTitle';

/** Props of `Head`. */
export interface HeadProps {
  m: TableviewModel;
  /** «Στοιχεία ως …», empty before the first answer. */
  asOf: string;
  ages: { text: string; tip: string } | null;
  stale: boolean;
}

/** The window that is open. */
type Ask = ListAsk | { k: 'saveAs' };

function Asks({ m, ask, actions, close }: { m: TableviewModel; ask: Ask; actions: ViewActions; close: () => void }) {
  const { views } = m;
  if (ask.k !== 'saveAs')
    return (
      <ListAsks
        ask={ask}
        views={views}
        actions={actions}
        hasOffices={m.hasOffices}
        allOffices={m.allOffices}
        close={close}
      />
    );
  return (
    <NameDialog
      mine={views.mine}
      desk={views.desk}
      choices={views.choices}
      onClose={close}
      closed={staysHome(m.def) || undefined}
      title="Αποθήκευση ως νέα προβολή"
      confirm="Αποθήκευση"
      // empty, unless the lines changed: then the new name is offered
      name={m.title === m.view.name ? '' : m.title}
      share="mine"
      onDone={actions.saveAs}
    />
  );
}

/** The word «αλλαγμένη» with the ways to keep the table or to take it back. */
function Changed({ m, onSaveAs }: { m: TableviewModel; onSaveAs: () => void }) {
  const actions = useViewActions(m);
  const keep = !m.blocked.length;
  return (
    <span className="tv__changed">
      <span className="tv__mark">αλλαγμένη</span>
      {keep && m.view.canChange && !m.isList && <Button onClick={actions.save}>Αποθήκευση</Button>}
      {keep && (
        <Button variant="outline" onClick={onSaveAs}>
          Αποθήκευση ως…
        </Button>
      )}
      <button type="button" className="tv__link" onClick={m.revert}>
        Πάρ' το πίσω
      </button>
    </span>
  );
}

/** The title row. */
export function Head({ m, asOf, ages, stale }: HeadProps) {
  const [ask, setAsk] = useState<Ask | null>(null);
  const actions = useViewActions(m);
  return (
    <header className="tv__head">
      <ViewTitle
        title={m.title}
        views={m.views}
        open={m.view.id}
        switching={m.switching}
        setSwitching={m.setSwitching}
        actions={actions}
        onPick={m.pickView}
        onFirst={m.setFirst}
        onAsk={setAsk}
      >
        {m.setup.changed && <Changed m={m} onSaveAs={() => setAsk({ k: 'saveAs' })} />}
      </ViewTitle>
      <p className={'tv__asof' + (stale ? ' tv__asof--stale' : '')}>
        {asOf}
        {ages && (
          <span className="tv__ages" data-tip={ages.tip}>
            {ages.text}
          </span>
        )}
      </p>
      {ask && <Asks m={m} ask={ask} actions={actions} close={() => setAsk(null)} />}
    </header>
  );
}

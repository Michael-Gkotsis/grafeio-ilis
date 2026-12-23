// The head of the page: the view name (it opens the view switch), the changed table with its buttons and the moment of the
// numbers.
//
// Purpose: `Head` and the windows the switch asks for.
// Does NOT: hold the state of the switch (model/useTableview.ts) or send commands (model/useViewActions.ts).
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-screen.test.ts, test/tableview-views-screen.test.ts.
import { useRef, useState } from 'react';
import { MEN_STAY, type TableDef } from '../../../../core/tableview';
import { useOrg } from '../../../shared/model';
import { Button } from '../../../shared/ui';
import { firstView, type PageView } from '../model/savedViews';
import { useViewActions } from '../model/useViewActions';
import type { TableviewModel } from '../model/useTableview';
import { ViewSwitch, type ViewAct } from './ViewSwitch';
import { DeleteViewDialog, NameDialog } from './ViewDialogs';
import { NewViewDialog } from './NewViewDialog';

/** Props of `Head`. */
export interface HeadProps {
  m: TableviewModel;
  /** «Στοιχεία ως …», empty before the first answer. */
  asOf: string;
  ages: { text: string; tip: string } | null;
  stale: boolean;
}

/** The window that is open. */
type Ask = { k: 'saveAs' } | { k: 'new' } | { k: 'rename'; view: PageView } | { k: 'delete'; view: PageView };

function Asks({ m, ask, close }: { m: TableviewModel; ask: Ask; close: () => void }) {
  const actions = useViewActions(m);
  const { org } = useOrg();
  const { views } = m;
  const names = { mine: views.mine, desk: views.desk, choices: views.choices, onClose: close };
  if (ask.k === 'delete')
    return <DeleteViewDialog name={ask.view.name} onDelete={() => actions.remove(ask.view)} onClose={close} />;
  const closedFor = (def: TableDef) => (def.cmp?.by === 'person' ? MEN_STAY : undefined);
  if (ask.k === 'rename')
    return (
      <NameDialog
        {...names}
        closed={closedFor(ask.view.def)}
        title="Μετονομασία προβολής"
        confirm="Μετονομασία"
        name={ask.view.name}
        share={ask.view.saved?.share ?? 'mine'}
        selfId={ask.view.id}
        onDone={(name, share) => actions.rename(ask.view, name, share)}
      />
    );
  if (ask.k === 'saveAs')
    return (
      <NameDialog
        {...names}
        closed={closedFor(m.def)}
        title="Αποθήκευση ως νέα προβολή"
        confirm="Αποθήκευση"
        // empty, unless the lines changed: then the new name is offered
        name={m.title === m.view.name ? '' : m.title}
        share="mine"
        onDone={actions.saveAs}
      />
    );
  return (
    <NewViewDialog
      list={views.list}
      mine={views.mine}
      desk={views.desk}
      hasOffices={m.hasOffices}
      allOffices={m.allOffices}
      offices={org?.children.length ?? 0}
      onCreate={actions.create}
      onClose={close}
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
      {keep && m.view.canChange && <Button onClick={actions.save}>Αποθήκευση</Button>}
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
  const button = useRef<HTMLButtonElement>(null);
  const [ask, setAsk] = useState<Ask | null>(null);
  const actions = useViewActions(m);
  const { view, views, switching } = m;
  const close = () => {
    m.setSwitching(false);
    button.current?.focus();
  };
  const act = (a: ViewAct, on?: PageView) => {
    close();
    if (a === 'new') setAsk({ k: 'new' });
    else if (a === 'rename' && on) setAsk({ k: 'rename', view: on });
    else if (a === 'delete' && on) setAsk({ k: 'delete', view: on });
    else if (a === 'first' && on) m.setFirst(on.id);
    else if (on) void actions.copy(on);
  };
  return (
    <header className="tv__head">
      <div className="tv__titlebox">
        <h1 className="tv__title">
          <button
            type="button"
            ref={button}
            className="tv__view"
            aria-haspopup="dialog"
            aria-expanded={switching}
            onClick={() => m.setSwitching(!switching)}
          >
            {m.title}
            <span className="tv__chev" aria-hidden="true" />
          </button>
        </h1>
        {m.setup.changed && <Changed m={m} onSaveAs={() => setAsk({ k: 'saveAs' })} />}
        {switching && (
          <ViewSwitch
            list={views.list}
            open={view.id}
            first={firstView(views.list, views.tvFirst).id}
            onPick={m.pickView}
            onAct={act}
            onClose={close}
          />
        )}
      </div>
      <p className={'tv__asof' + (stale ? ' tv__asof--stale' : '')}>
        {asOf}
        {ages && (
          <span className="tv__ages" data-tip={ages.tip}>
            {ages.text}
          </span>
        )}
      </p>
      {ask && <Asks m={m} ask={ask} close={() => setAsk(null)} />}
    </header>
  );
}

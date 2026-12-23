// The windows the view switch asks for: a new view, a new name, the question before a delete.
//
// Purpose: `ListAsks`; the ONE place that opens «Νέα προβολή», also from the page with no view.
// Does NOT: ask for the name of «Αποθήκευση ως…» (ui/Head.tsx, it needs the open table).
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-views-screen.test.ts.
import { staysHome } from '../../../../core/tableview';
import { useOrg } from '../../../shared/model';
import type { PageView } from '../model/savedViews';
import type { ListActions } from '../model/useViewActions';
import type { Views } from '../model/useViews';
import { NewViewDialog } from './NewViewDialog';
import { DeleteViewDialog, NameDialog } from './ViewDialogs';

/** The window that is open. */
export type ListAsk = { k: 'new' } | { k: 'rename'; view: PageView } | { k: 'delete'; view: PageView };

/** Props of `ListAsks`. */
export interface ListAsksProps {
  ask: ListAsk;
  views: Views;
  actions: ListActions;
  hasOffices: boolean;
  /** The table is over the offices below. */
  allOffices: boolean;
  close: () => void;
}

/** The window of `ask`. */
export function ListAsks({ ask, views, actions, hasOffices, allOffices, close }: ListAsksProps) {
  const { org } = useOrg();
  if (ask.k === 'delete')
    return <DeleteViewDialog name={ask.view.name} onDelete={() => actions.remove(ask.view)} onClose={close} />;
  if (ask.k === 'rename')
    return (
      <NameDialog
        mine={views.mine}
        desk={views.desk}
        choices={views.choices}
        onClose={close}
        closed={staysHome(ask.view.def) || undefined}
        title="Μετονομασία προβολής"
        confirm="Μετονομασία"
        name={ask.view.name}
        share={ask.view.saved.share}
        selfId={ask.view.id}
        onDone={(name, share) => actions.rename(ask.view, name, share)}
      />
    );
  return (
    <NewViewDialog
      list={views.list}
      mine={views.mine}
      desk={views.desk}
      hasOffices={hasOffices}
      allOffices={allOffices}
      offices={org?.children.length ?? 0}
      onCreate={actions.create}
      onClose={close}
    />
  );
}

// The windows the view switch asks for: a new name and the question before a delete.
//
// Purpose: `ListAsks`. «Νέα προβολή» is not a window: it is the guide (ui/Guide.tsx).
// Does NOT: ask for the name of «Αποθήκευση ως…» (ui/Head.tsx, it needs the open table).
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-views-screen.test.ts.
import { staysHome } from '../../../../core/tableview';
import type { PageView } from '../model/savedViews';
import type { ListActions } from '../model/useViewActions';
import type { Views } from '../model/useViews';
import { DeleteViewDialog, NameDialog } from './ViewDialogs';

/** The window that is open. */
export type ListAsk = { k: 'rename'; view: PageView } | { k: 'delete'; view: PageView };

/** Props of `ListAsks`. */
export interface ListAsksProps {
  ask: ListAsk;
  views: Views;
  actions: ListActions;
  close: () => void;
}

/** The window of `ask`. */
export function ListAsks({ ask, views, actions, close }: ListAsksProps) {
  if (ask.k === 'delete')
    return <DeleteViewDialog name={ask.view.name} onDelete={() => actions.remove(ask.view)} onClose={close} />;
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
}

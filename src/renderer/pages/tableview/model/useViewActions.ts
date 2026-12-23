// What the user does with a view: write over it, save a copy, rename, delete, make a new one.
//
// Purpose: `useViewActions(m)` = one function for each action; each sends one command and opens the view it made.
// Does NOT: ask before a delete or for a name (the windows in ui/ do).
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-views-screen.test.ts.
import type { ViewShare, SavedView } from '../../../../core/tableview/savedView';
import type { TableDef } from '../../../../core/tableview';
import { useStore } from '../../../shared/model';
import { useToast } from '../../../shared/ui';
import { openLookOf } from './openLook';
import { viewDef } from '../../../../core/tableview/savedView';
import { colNames, copyName, keptDef, newViewId, type PageView } from './savedViews';
import { defShown, withClosed } from './shownCols';
import type { TableviewModel } from './useTableview';

/** The actions on the views. */
export function useViewActions(m: TableviewModel) {
  const { state, today, undoMark } = useStore();
  const toast = useToast();
  const { views } = m;
  const desk = views.desk !== 'main' ? { desk: views.desk } : {};
  // a view saved while «Όλη η Μονάδα» is shown asks every office also from the own office
  const everyNow = () => m.scope === 'ALL' || (!m.hasOffices && !!m.view.saved?.every);
  const put = async (view: SavedView): Promise<boolean> => {
    const done = await views.send({ t: 'saveView', view });
    if (done) m.showSaved(view.id);
    return !!done;
  };
  const fresh = (
    name: string,
    def: TableDef,
    share: ViewShare,
    every: boolean,
    old?: Record<string, string>,
  ): SavedView => ({
    id: newViewId(),
    name,
    def: keptDef(def),
    at: today,
    share,
    ...desk,
    ...(every && { every: true as const }),
    names: colNames(state, def, old),
  });
  return {
    /** «Αποθήκευση»: the changed table over the own view. */
    save: () => {
      const saved = m.view.saved!;
      const { every: _e, ...rest } = saved;
      // the columns of closed functions are not on the screen, and stay in the view
      const stored = viewDef(saved);
      const def = stored ? withClosed(state.settings, stored, keptDef(m.def)) : keptDef(m.def);
      return put({
        ...rest,
        def,
        names: colNames(state, def, saved.names),
        ...(everyNow() && { every: true as const }),
      });
    },
    /** «Αποθήκευση ως…»: the table as it is on the screen, as a new view. */
    saveAs: (name: string, share: ViewShare) => {
      // the new view opens like the one it was made from
      const look = openLookOf(m.view, views.tvLook);
      return put({ ...fresh(name, m.def, share, everyNow(), m.view.saved?.names), ...(look && { look }) });
    },
    /** «Νέα προβολή»: a table of lines per office asks every office. */
    create: (name: string, def: TableDef, every: boolean) => put(fresh(name, def, 'mine', m.scope === 'ALL' || every)),
    rename: async (view: PageView, name: string, share: ViewShare) =>
      !!(await views.send({ t: 'renameView', id: view.id, name, share })),
    remove: async (view: PageView) => {
      const done = await views.send({ t: 'deleteView', id: view.id });
      if (done && !views.away) toast({ text: 'Διαγράφηκε η προβολή «' + view.name + '»', actions: [undoMark()] });
      return !!done;
    },
    /** «Αντίγραφο»: an own view with the same table, opened. */
    copy: async (view: PageView) => {
      const name = copyName(
        view.name,
        views.list.map((v) => v.name),
      );
      // an own or shared view of this office is copied by the command, so all it carries comes with it
      // (not when it has closed columns: a copy does not get them)
      const stored = view.saved && viewDef(view.saved);
      const whole = !stored || defShown(state.settings, stored) === stored;
      if (whole && (view.section === 'own' || view.section === 'other')) {
        const done = await views.send({ t: 'copyView', id: view.id, name, ...desk });
        const made = done?.find((v) => v.name === name && !v.from);
        if (made) m.showSaved(made.id);
        return !!made;
      }
      return put(fresh(name, view.def, 'mine', view.every && m.hasOffices, view.saved?.names));
    },
  };
}

/** What `useViewActions` returns. */
export type ViewActions = ReturnType<typeof useViewActions>;

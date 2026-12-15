// The state of Στελέχη › Υπηρεσίες στελεχών › «Σ.Ι. και καταστάσεις» (PA.6a): the tables, the view (route param `csiv`) and the commands.
//
// Purpose: `useCadreSi` gives the two tables (computed once per change of the cadre or the settings), the view, and the actions:
//   flip a cell, «Όλες «Ναι»», «Όπως τα έφερε η εφαρμογή». Each is ONE command `setCadreWho` = one undo.
// Does NOT: hold a rule (core/cadre/cadreWhoRules.ts, model/cadreSi.ts) or draw anything.
// Owner layer: renderer/pages/cadre. Why: one scan per change, no hook per row (rows get props).
// Covering test: test/pa6-cadre-si-screen.test.ts.
import { useMemo } from 'react';
import { resetTable, setAll, setCell } from '../../../../core/cadre/cadreWhoRules';
import { useNav, useStore } from '../../../shared/model';
import { cadreSiView, siViewOf, type SiMode, type SiRowView } from './cadreSi';

/** Everything the part reads and calls. */
export function useCadreSi() {
  const { state, run } = useStore();
  const nav = useNav();
  const mode = siViewOf(nav.params.csiv);
  const view = useMemo(
    () => cadreSiView(state),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.cadreList, state.settings],
  );
  const cur = state.settings.cadreWho;
  const flip = (part: 'si' | 'st', row: SiRowView, i: number) => {
    const svc = view.services[i];
    return run({
      t: 'setCadreWho',
      cadreWho: setCell(cur, part, row.key, svc.id, !row.does[i], row.col),
      text: 'Σ.Ι. και καταστάσεις στελεχών: ' + row.label + ', ' + svc.short + ': ' + (row.does[i] ? 'Όχι' : 'Ναι'),
    });
  };
  const allYes = (part: 'si' | 'st') =>
    run({
      t: 'setCadreWho',
      cadreWho: setAll(
        cur,
        part,
        part === 'si' ? view.si : view.st,
        view.services.map((v) => v.id),
        true,
      ),
      text: 'Σ.Ι. και καταστάσεις στελεχών: όλες «Ναι»',
    });
  const reset = (part: 'si' | 'st') =>
    run({
      t: 'setCadreWho',
      cadreWho: resetTable(cur, part),
      text: 'Σ.Ι. και καταστάσεις στελεχών: όπως τα έφερε η εφαρμογή',
    });
  const setMode = (v: SiMode) => nav.set({ csiv: v === 'grid' ? undefined : v });
  return { mode, view, flip, allYes, reset, setMode };
}

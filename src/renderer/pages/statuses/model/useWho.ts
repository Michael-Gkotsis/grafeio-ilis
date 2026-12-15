// State of the switch «Στρατιώτες / Στελέχη / Όλοι» on a status page (PA.2).
// Purpose: `useWho` reads the store and the route and gives the page the view (`who`), the tiles, the kind that filters
//   the list, the cadre rows and the two actions.
// Does NOT: draw anything (ui/ does), save anything (the choice is the route params `stWho` and `stKind`, nothing else) or
//   write a status.
// Owner layer: renderer/pages/statuses. Why: one hook keeps the hook order of `WhoBody` simple and the rules pure in
//   model/whoView.ts.
// Covering test: test/pa2-who-screen.test.ts.
import { useMemo } from 'react';
import { personMap } from '../../../../shared/rules';
import { useNowMin } from '../../../shared/lib/clock';
import { useNav, useStore } from '../../../shared/model';
import { LISTS_TAB } from '../../../features/list-edit';
import {
  activeKind,
  cadreRows,
  innerTabOf,
  nextKind,
  pageItems,
  tilesOf,
  whoOf,
  type CadreRow,
  type InnerTab,
  type StatusWho,
  type Tile,
  type WhoPage,
} from './whoView';

/** What `WhoBody` draws from. */
export interface WhoModel {
  who: StatusWho;
  inner: InnerTab;
  tiles: Tile[];
  /** The kind that filters the list ('' = all). */
  kind: string;
  rows: CadreRow[];
  /** A press on a tile: sets or clears `stKind`. */
  pick: (kind: string) => void;
  /** The route that opens Στελέχη › «Πρόγραμμα αδειών». */
  openPlan: () => void;
}

/** @param page the status page (not «Αιτήσεις»: the cadre have no requests) */
export function useWho(page: WhoPage): WhoModel {
  const { state, today } = useStore();
  const nav = useNav();
  const now = useNowMin();
  const who = whoOf(nav.params.stWho);
  const pm = useMemo(() => personMap(state.people), [state.people]);
  const items = useMemo(
    () => pageItems(state, pm, page, today, now),
    [state.statuses, state.people, state.cadreAbs, state.cadreList, state.settings.lists, pm, page, today, now],
  );
  const tiles = useMemo(() => tilesOf(items, who, today), [items, who, today]);
  const kind = activeKind(nav.params.stKind, tiles);
  const rows = useMemo(
    () => (who === 's' ? [] : cadreRows(state, page, today, kind)),
    [state.cadreAbs, state.cadreList, state.settings.lists, who, page, today, kind],
  );
  const inner = innerTabOf(page, nav.params, LISTS_TAB);
  return {
    who,
    inner,
    tiles,
    kind,
    rows,
    pick: (k) => nav.set({ stKind: nextKind(kind, k) }),
    openPlan: () => nav.go('cadre', { cview: 'plan' }),
  };
}

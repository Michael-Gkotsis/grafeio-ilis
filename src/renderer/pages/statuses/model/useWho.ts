// State of the switch «Στρατιώτες / Στελέχη / Όλοι» on a status page (PA.2).
// Purpose: `useWho` reads the store and the route and gives the page the view (`who`), the tiles, the kind that filters
//   the list, the cadre rows and the two actions.
// Does NOT: draw anything (ui/ does), save anything (the choice is the route params `stWho` and `stKind`, nothing else) or
//   write a status.
// Owner layer: renderer/pages/statuses. Why: one hook keeps the hook order of `WhoBody` simple and the rules pure in
//   model/whoView.ts.
// Covering test: test/pa2-who-screen.test.ts.
import { useEffect, useMemo, useState } from 'react';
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
  /** False on the first paint: the tiles are not made yet (the row keeps its place). */
  ready: boolean;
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

/**
 * @param page the status page (not «Αιτήσεις»: the cadre have no requests)
 * @param atOnce the tiles in the first render (a test seam: server renders run no effects; the page never passes it)
 */
export function useWho(page: WhoPage, atOnce = false): WhoModel {
  const { state, today } = useStore();
  const nav = useNav();
  const now = useNowMin();
  const who = whoOf(nav.params.stWho);
  const pm = useMemo(() => personMap(state.people), [state.people]);
  // The tiles come one moment after the first paint of the page (and of each switch): the list is what the user came for,
  // and on the bench the tiles with their 30-day lines made the pages ~25 ms slower to open. The row keeps its height.
  const shownKey = page + '|' + who;
  const [readyKey, setReadyKey] = useState('');
  useEffect(() => {
    // after the next frame: a plain timeout can run before the browser paints the list
    let t = 0;
    const f = requestAnimationFrame(() => {
      t = window.setTimeout(() => setReadyKey(shownKey), 0);
    });
    return () => {
      cancelAnimationFrame(f);
      clearTimeout(t);
    };
  }, [shownKey]);
  const ready = atOnce || readyKey === shownKey;
  const items = useMemo(
    () => (ready ? pageItems(state, pm, page, today, now) : []),
    [ready, state.statuses, state.people, state.cadreAbs, state.cadreList, state.settings.lists, pm, page, today, now],
  );
  const tiles = useMemo(() => (ready ? tilesOf(items, who, today) : []), [ready, items, who, today]);
  // before the tiles exist the kind of the route still filters the list, so the list does not change under the user
  const kind = ready
    ? activeKind(nav.params.stKind, tiles)
    : typeof nav.params.stKind === 'string'
      ? nav.params.stKind
      : '';
  const rows = useMemo(
    () => (who === 's' ? [] : cadreRows(state, page, today, kind)),
    [state.cadreAbs, state.cadreList, state.settings.lists, who, page, today, kind],
  );
  const inner = innerTabOf(page, nav.params, LISTS_TAB);
  return {
    who,
    ready,
    inner,
    tiles,
    kind,
    rows,
    pick: (k) => nav.set({ stKind: nextKind(kind, k) }),
    openPlan: () => nav.go('cadre', { cview: 'plan' }),
  };
}

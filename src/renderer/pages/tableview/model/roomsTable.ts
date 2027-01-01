// The table that «Θάλαμοι» › «Πίνακας» opens on «Αναλύσεις»: a new table of one line for each θάλαμος.
//
// Purpose: `useRoomsTable` = takes the route param `tvrooms` once and puts the table on the page; `ROOMS_VIEW` =
//   what stands for the open view when the office has none.
// Does NOT: save anything; the table is kept only with «Αποθήκευση ως…».
// Owner layer: renderer/pages/tableview.
// Why: the table never takes the place of a saved view, so it is a table apart (model/useSetup.ts).
// Covering test: test/tableview-rooms-open.test.ts.
import { useEffect } from 'react';
import type { RowSpec } from '../../../../core/tableview';
import { useNav, useStore } from '../../../shared/model';
import { newDef } from './newView';
import { periodText } from './period';
import type { PageView } from './savedViews';
import type { Setup } from './useSetup';
import { THING_TITLES } from './views';

const ROOMS: RowSpec = { by: 'thing', of: 'room' };

/** The stand-in of the open view: no id, nothing can be written over it. */
export const ROOMS_VIEW: PageView = {
  id: '',
  name: THING_TITLES.room,
  def: { v: 1, row: ROOMS, cols: [], period: { k: 'month' } },
  section: 'own',
  saved: { id: '', name: THING_TITLES.room, def: {}, at: '', share: 'mine' },
  canChange: false,
  readable: true,
  every: false,
};

/** Puts the table of the θάλαμοι on the page when another page asked for it. */
export function useRoomsTable(setup: Setup): void {
  const { state } = useStore();
  const nav = useNav();
  useEffect(() => {
    if (!nav.params.tvrooms) return;
    const def = newDef(state, ROOMS, false);
    setup.open(def, THING_TITLES.room, true);
    nav.set({ tvrooms: undefined, tvp: periodText(def.period) });
  }, [nav.params.tvrooms]);
}

// The one menu of the table: which heading or row name it is on, and what each of its rows does.
//
// Purpose: `useHeadMenu` = open state, the rows with their actions, `openCol` / `openRow`.
// Does NOT: draw the menu (ui/HeadMenu.tsx) or decide the rows (model/headMenu.ts).
// Owner layer: renderer/pages/tableview.
// Why: one menu for the page, so the table keeps its one press handler.
// Covering test: test/tableview-headmenu.test.ts.
import { useState } from 'react';
import { useNav, useReadOnly, useStore } from '../../../shared/model';
import { isOwnId, isRowId, type TableDef, termCols, textsOf } from '../../../../core/tableview';
import { colOf, dropCol, endChoices, hideOff, hideRows, moveCol, setBar, setSort, toggleEnd } from './edit';
import { setPct } from './pctEdit';
import { otherCols, type Picking, pctRows } from './usePctRows';
import { defaultEnds } from '../../../../core/tableview/ends';
import { deleteOwn, isRunning } from './ownEdit';
import { deleteOwnRow, moveOwnRow } from './ownRowEdit';
import type { Grid, GRow } from './grid';
import {
  colMenu,
  filterKindFor,
  type MenuId,
  type MenuItem,
  neighbour,
  ownRowMenu,
  rowMenu,
  type RowTarget,
  thingMenu,
  withFilterLine,
} from './headMenu';
import { findBy, focusBy, focusSoon } from './tableFocus';
import { keysOf } from './compare';
import { useCompare } from './useCompare';
import type { RowPick } from './useRowPick';
import type { Shown } from './useTable';
import type { TableviewModel } from './useTableview';
import { colShown } from './shownCols';
import { fnShown } from '../../../shared/lib/functions';

/** What the menu is on. */
export interface MenuAt {
  kind: 'col' | 'row';
  id: string;
}

/** A row of the menu with its action. */
export type MenuRow = MenuItem & { run: () => void };

/** The soldiers of a group line: the rows under it until the next group line. */
function underOf(grid: Grid, key: string): string[] {
  const at = grid.rows.findIndex((r) => r.key === key);
  const rest = grid.rows.slice(at + 1);
  const end = rest.findIndex((r) => r.group);
  return (end < 0 ? rest : rest.slice(0, end)).map((r) => r.key);
}

function targetOf(shown: Shown, row: GRow): RowTarget {
  const by = shown.def.row.by;
  if (by !== 'person' && by !== 'thing') return 'row';
  if (row.group) return 'group';
  return by === 'person' || row.pid !== undefined || row.cid !== undefined ? 'person' : 'row';
}

/** The rows of the menu of an own row's name, with their actions. */
function ownRowRows(m: TableviewModel, grid: Grid | null, key: string): MenuRow[][] {
  const mine = grid?.mine ?? [];
  const at = mine.findIndex((r) => r.key === key);
  if (at < 0) return [];
  const run: Partial<Record<MenuId, () => void>> = {
    edit: () => m.open({ k: 'ownRow', id: key }),
    back: () => m.setup.change((d) => moveOwnRow(d, key, -1)),
    fwd: () => m.setup.change((d) => moveOwnRow(d, key, 1)),
    meaning: () => m.open({ k: 'meaning', col: key }),
    delete: () => {
      const next = neighbour(
        mine.map((r) => r.key),
        key,
      );
      focusSoon(() => (next ? findBy('rowhead', next) : document.querySelector<HTMLElement>('.tv__t [data-plus]')));
      m.setup.change((d) => deleteOwnRow(d, key));
    },
  };
  return ownRowMenu(at, mine.length, !!m.def.turned).map((g) => g.map((i) => ({ ...i, run: run[i.id]! })));
}

interface Ctx {
  m: TableviewModel;
  shown: Shown | null;
  grid: Grid | null;
  pick: RowPick;
}

function useColRows({ m, shown }: Ctx, ask: (p: Picking) => void): (id: string) => MenuRow[][] {
  const { state } = useStore();
  return (id) => {
    const col = colOf(state, m.def, id);
    if (!col || !shown) return [];
    const kind = filterKindFor(state, m.def, id, m.allOffices);
    const filter = () => {
      const lines = kind && withFilterLine(m.setup.lines(kind), col, kind);
      if (!kind || !lines) return;
      m.setup.setLines(kind, lines);
      m.open({ k: 'setup', tab: 'filters' });
      // the field after the column of the new line: how it compares
      focusSoon(() =>
        [...document.querySelectorAll<HTMLElement>(`.tv__cond[data-kind="${kind}"][data-f="${id}"]`)]
          .at(-1)
          ?.querySelector<HTMLElement>('.tv__cond-more button, .tv__cond-more input'),
      );
    };
    const gone = (change: (d: TableDef) => TableDef) => () => {
      focusBy('head', neighbour(m.def.cols, id));
      m.setup.change(change, true);
    };
    const hide = gone((d) => dropCol(d, id));
    const sort = (dir: 'up' | 'down') => () =>
      m.setup.change((d) => setSort(d, d.sort?.col === id && d.sort.dir === dir ? undefined : { col: id, dir }));
    const run: Partial<Record<MenuId, () => void>> = {
      up: sort('up'),
      down: sort('down'),
      filter,
      back: () => m.setup.change((d) => moveCol(d, id, -1), true),
      fwd: () => m.setup.change((d) => moveCol(d, id, 1), true),
      hide,
      bar: () => m.setup.change((d) => setBar(d, id, !d.bars?.includes(id))),
      meaning: () => m.open({ k: 'meaning', col: id }),
      derive: () => m.open({ k: 'own', from: id }),
      edit: () => m.open({ k: 'own', id }),
      delete: gone((d) => deleteOwn(d, id)),
    };
    for (const e of endChoices(m.def))
      run[`end:${e.key}`] = () => m.setup.change((d) => toggleEnd(d, e.key, !defaultEnds(d).includes(e.key)));
    const own = isOwnId(id);
    const terms = () =>
      termCols(textsOf(state, m.def), m.def.row, m.allOffices, m.def.count).filter((c) => colShown(state.settings, c));
    const derive = !own && terms().some((t) => t.id === id);
    // a yes / no of one record has no bar
    const numeric = !!shown.def.cols.includes(id) && col.val !== 'text' && !col.date && !(col.of && col.val === 'set');
    const pct = pctRows(state, { def: m.def, allOffices: m.allOffices, change: m.setup.change }, id, ask);
    Object.assign(run, pct.run);
    const running = isRunning(m.def, id);
    const menu = colMenu({ col, def: m.def, numeric, filter: !!kind, own, running, derive, pct: pct.menu });
    return menu.map((g) => g.map((i) => ({ ...i, run: run[i.id]! })));
  };
}

function useRowRows({ m, shown, grid, pick }: Ctx): (key: string) => MenuRow[][] {
  const nav = useNav();
  const readOnly = useReadOnly();
  const { state } = useStore();
  const cmp = useCompare(m);
  return (key) => {
    if (isRowId(key)) return ownRowRows(m, grid, key);
    const at = grid ? grid.rows.findIndex((r) => r.key === key) : -1;
    const row = grid?.rows[at];
    // a line under a line of offices has no menu
    if (!row || !grid || !shown || row.depth) return [];
    // the lines of a comparison are in the order of its things
    const thing = m.def.cmp ? keysOf(m.def)[at] : undefined;
    if (thing !== undefined) {
      const run: Partial<Record<MenuId, () => void>> = {
        left: () => cmp.move(thing, -1),
        right: () => cmp.move(thing, 1),
        drop: () => cmp.drop(thing),
      };
      return thingMenu(at, grid.rows.length).map((g) => g.map((i) => ({ ...i, run: run[i.id]! })));
    }
    const target = targetOf(shown, row);
    const keys = target === 'group' ? underOf(grid, key) : [key];
    const fn = row.pid !== undefined ? 'people' : row.cid !== undefined ? 'cadre' : '';
    const card = !!fn && fnShown(state.settings, fn) && shown.scope === 'own' && !readOnly;
    const hide = () => {
      const gone = new Set(target === 'group' ? [key, ...keys] : keys);
      focusBy(
        'rowhead',
        neighbour(
          grid.rows.map((r) => r.key),
          key,
          gone,
        ),
      );
      m.setup.change((d) => hideRows(d, keys));
    };
    const run: Partial<Record<MenuId, () => void>> = {
      card: () =>
        row.pid !== undefined
          ? nav.openPerson(
              row.pid,
              grid.rows.flatMap((r) => (r.pid === undefined ? [] : [r.pid])),
            )
          : nav.openCadre(
              row.cid!,
              grid.rows.flatMap((r) => (r.cid === undefined ? [] : [r.cid])),
            ),
      hide,
      hideGroup: hide,
      choose: () => {
        pick.start();
        focusSoon(() => findBy('tick', key) ?? document.querySelector<HTMLElement>('.tv__t [data-tick]'));
      },
    };
    return rowMenu(target, card, hideOff(m.def, keys.length)).map((g) => g.map((i) => ({ ...i, run: run[i.id]! })));
  };
}

/** The menu of the table. */
export function useHeadMenu(c: Ctx) {
  const table = (c.shown?.key ?? '') + '|' + (c.shown?.def.row.by ?? '');
  const [kept, setKept] = useState<(MenuAt & { table: string }) | null>(null);
  const [picking, setPicking] = useState<Picking | null>(null);
  const colRows = useColRows(c, setPicking);
  const rowRows = useRowRows(c);
  const at = kept?.table === table ? kept : null;
  const rows = at ? (at.kind === 'col' ? colRows(at.id) : rowRows(at.id)) : [];
  const { state } = useStore();
  const open = (kind: MenuAt['kind'], id: string) => {
    setPicking(null);
    setKept(at?.kind === kind && at.id === id ? null : { kind, id, table });
  };
  const asked = at?.kind === 'col' && picking?.id === at.id ? picking : null;
  return {
    at: rows.length ? at : null,
    rows,
    picker: asked && {
      terms: otherCols(state, c.m, asked.id),
      onPick: (col: string) => {
        c.m.setup.change((d) => setPct(d, asked.id, { show: asked.show, of: { col } }), true);
        setPicking(null);
      },
    },
    openCol: (id: string) => open('col', id),
    openRow: (id: string) => open('row', id),
    close: () => {
      setPicking(null);
      setKept(null);
    },
  };
}

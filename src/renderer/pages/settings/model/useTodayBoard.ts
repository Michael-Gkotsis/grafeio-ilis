// State and actions of Ρυθμίσεις › Σήμερα: every press is ONE `setSettings`, so one «Αναίρεση» takes it back.
//
// Purpose: `useTodayBoard`.
// Does NOT: draw (ui/sections/today) or hold the rules (model/todayBoard.ts, shared/lib/todayBoard.ts).
// Owner layer: renderer/pages/settings. Why: the first press writes the page of always with the change in it; opening the
//   tab writes nothing.
// Covering test: test/today-board-screen.test.ts.
import type { TodayPage, WidgetSize } from '../../../../core/model/todayPage';
import { changedView, readTodayViews, withoutView, type TodayView } from '../../../../core/tableview/todayViews';
import { dayItems } from '../../../features/day-forms';
import { useOrg, useStore } from '../../../shared/model';
import {
  addedWidget,
  dropAt,
  droppedWidget,
  layoutCmd,
  movePast,
  movedWidget,
  pageNow,
  removedWidget,
  sizedWidget,
  withJobKind,
  withTiles,
} from '../../../shared/lib/todayBoard';
import { WIDGETS } from '../../../shared/lib/todayWidgets';
import { addable, boardOf, jobRows, tileBase, tileRows, type BoardItem } from './todayBoard';

const SIZE_WORD: Record<WidgetSize, string> = { s: 'Μικρό', m: 'Μεσαίο', l: 'Μεγάλο' };

/** What the tiles of a widget are called in the history. */
const inside = (item: BoardItem) => '«' + item.name + '»';

export function useTodayBoard() {
  const { state, run, today, tomorrow } = useStore();
  const { org } = useOrg();
  const st = state.settings;
  const papers = dayItems(state, today, tomorrow).length;
  const board = boardOf(st, org, state.tableViews, papers);
  const page = pageNow(st);
  const seen = board.map((b) => b.id);
  const chosen = readTodayViews(st.todayViews);
  // no toast: the board shows each press at once, and a row of toasts would cover it
  const save = (next: TodayPage, text: string, views?: TodayView[]) =>
    void run(layoutCmd(next, 'Σήμερα: ' + text, views), false);

  const tiles = (id: string) =>
    tileBase(
      st,
      page.w.find((w) => w.id === id),
      id,
      papers,
    );
  const openTiles = (id: string) => tileRows(st, page, id, papers);
  const tileName = (id: string, key: string) => openTiles(id).find((r) => r.key === key)?.label ?? key;

  return {
    board,
    page,
    stored: st.todayPage !== undefined,
    addable: addable(st, org, board),
    tileRows: openTiles,
    jobRows: () => jobRows(st, page),
    add: (id: string) => {
      const name = WIDGETS.find((d) => d.id === id)!.label(st, org);
      save(addedWidget(page, id), 'μπήκε «' + name + '»');
    },
    remove: (item: BoardItem) =>
      save(
        removedWidget(page, item.id),
        'βγήκε «' + item.name + '»',
        item.view ? withoutView(chosen, item.view) : undefined,
      ),
    size: (item: BoardItem, size: WidgetSize) => {
      const text = inside(item) + ' σε μέγεθος ' + SIZE_WORD[size];
      // the width of a view is in `todayViews`, where its card reads it
      if (item.view) save(page, text, changedView(chosen, item.view, { wide: size === 'l' }));
      else save(sizedWidget(page, item.id, size), text);
    },
    move: (item: BoardItem, by: -1 | 1) => save(movedWidget(page, seen, item.id, by), 'άλλαξε θέση ' + inside(item)),
    drop: (id: string, target: string) => {
      const item = board.find((b) => b.id === id);
      if (item && id !== target) save(droppedWidget(page, id, target), 'άλλαξε θέση ' + inside(item));
    },
    tick: (item: BoardItem, key: string, on: boolean) => {
      const base = tiles(item.id);
      const next = on ? [...base.filter((k) => k !== key), key] : base.filter((k) => k !== key);
      const word = (on ? 'μπήκε «' : 'βγήκε «') + tileName(item.id, key) + '»';
      save(withTiles(page, item.id, next), item.name + ': ' + word);
    },
    moveTile: (item: BoardItem, key: string, by: -1 | 1) => {
      const shown = openTiles(item.id).filter((r) => r.on);
      const next = movePast(
        tiles(item.id),
        shown.map((r) => r.key),
        key,
        by,
      );
      save(withTiles(page, item.id, next), item.name + ': άλλαξε θέση «' + tileName(item.id, key) + '»');
    },
    dropTile: (item: BoardItem, key: string, target: string) => {
      const next = dropAt(tiles(item.id), key, target);
      if (next !== tiles(item.id) && key !== target)
        save(withTiles(page, item.id, next), item.name + ': άλλαξε θέση «' + tileName(item.id, key) + '»');
    },
    job: (kind: string, on: boolean) => {
      const label = jobRows(st, page).find((r) => r.key === kind)?.label ?? kind;
      save(withJobKind(page, kind, on), (on ? 'δείχνει τις δουλειές «' : 'κρύβει τις δουλειές «') + label + '»');
    },
    reset: () => void run(layoutCmd(undefined, 'Σήμερα: όπως τα έφερε η εφαρμογή')),
  };
}

/** What the parts of the tab read and press. */
export type TodayBoardModel = ReturnType<typeof useTodayBoard>;

// What Ρυθμίσεις › Σήμερα shows: the widgets of the board, what can be added, and the choices of one widget.
//
// Purpose: `boardOf`, `addable`, `tileRows`, `tileBase` (the stored or the default tiles) and `jobRows`.
// Does NOT: change the page (shared/lib/todayBoard.ts), run a command (useTodayBoard.ts) or draw.
// Owner layer: renderer/pages/settings (pure). Why: the board must show what «Σήμερα» draws, by the same rules, and no id,
//   tile or kind that it does not show may leave the stored page.
// Covering test: test/today-board.test.ts.
import type { Settings } from '../../../../core/model/settings';
import type { TodayPage, TodayWidget, WidgetSize } from '../../../../core/model/todayPage';
import type { OrgFile } from '../../../../core/org';
import { readViews } from '../../../../core/tableview/savedView';
import type { AppState } from '../../../../shared/domain';
import { pageNow, placedOf } from '../../../shared/lib/todayBoard';
import { JOB_KINDS, NOW_TILES, WIDGETS, tileKeys, viewIdOf, type TileDef } from '../../../shared/lib/todayWidgets';

/** A widget of the board. */
export interface BoardItem {
  id: string;
  name: string;
  size: WidgetSize;
  /** The sizes it can have; one or none = no choice. */
  sizes: readonly WidgetSize[];
  /** The id of the view of «Αναλύσεις», when the widget is one. */
  view?: string;
  /** The names of the tiles it shows (`do` and `now`). */
  chips: string[];
}

/** A row with a tick: a tile or a kind of job. */
export interface ChoiceRow {
  key: string;
  label: string;
  on: boolean;
}

const VIEW_SIZES: readonly WidgetSize[] = ['m', 'l'];

/** The card of the office above draws nothing with no office above, so the board does not offer it either. */
const drawn = (id: string, org: OrgFile | null): boolean => id !== 'parent' || !!org?.parent;

const tilesOf = (id: string): readonly TileDef[] | undefined => WIDGETS.find((d) => d.id === id)?.tiles;

/**
 * The tiles of `do` or `now` as the page holds them: the stored ones (also those that are closed or unknown), else the
 * ones the page shows with no choice.
 * @param papers - the open papers of the day, for «Τα χαρτιά της μέρας»
 */
export function tileBase(st: Settings, w: TodayWidget | undefined, id: string, papers: number): string[] {
  if (w?.tiles) return w.tiles;
  return id === 'do' ? tileKeys(st, papers, false) : NOW_TILES.map((t) => t.key);
}

/** The open tiles of a widget: the ticked ones first in their order, then the others. */
export function tileRows(st: Settings, page: TodayPage, id: string, papers: number): ChoiceRow[] {
  const open = (tilesOf(id) ?? []).filter((t) => t.shown(st));
  const base = tileBase(
    st,
    page.w.find((w) => w.id === id),
    id,
    papers,
  );
  const on = base.flatMap((k) => open.filter((t) => t.key === k));
  const row = (t: TileDef, ticked: boolean): ChoiceRow => ({ key: t.key, label: t.label(st), on: ticked });
  return [...on.map((t) => row(t, true)), ...open.filter((t) => !on.includes(t)).map((t) => row(t, false))];
}

/** The switches of the job list: not the ones that cannot go off, not the ones of a closed function. */
export const jobRows = (st: Settings, page: TodayPage): ChoiceRow[] =>
  JOB_KINDS.filter((k) => !k.keep && (k.shown?.(st) ?? true)).map((k) => ({
    key: k.id,
    label: k.label,
    on: !page.offJobs?.includes(k.id),
  }));

/**
 * The widgets the user sees, in the order of the page. A view that is gone draws nothing, so it is not here.
 * @param views - `state.tableViews`, for the names
 * @param papers - the open papers of the day
 */
export function boardOf(st: Settings, org: OrgFile | null, views: AppState['tableViews'], papers: number): BoardItem[] {
  const page = pageNow(st);
  const names = new Map(readViews(views).map((v) => [v.id, v.name]));
  return placedOf(st, page).flatMap((w): BoardItem[] => {
    const view = viewIdOf(w.id);
    if (view !== null) {
      const name = names.get(view);
      return name === undefined ? [] : [{ id: w.id, name, size: w.size, sizes: VIEW_SIZES, view, chips: [] }];
    }
    if (!drawn(w.id, org)) return [];
    const def = WIDGETS.find((d) => d.id === w.id)!;
    const chips = def.tiles ? tileRows(st, page, w.id, papers).flatMap((r) => (r.on ? [r.label] : [])) : [];
    return [{ id: w.id, name: def.label(st, org), size: w.size, sizes: def.sizes, chips }];
  });
}

/** The widgets that are open and not on the board. */
export function addable(st: Settings, org: OrgFile | null, board: readonly BoardItem[]) {
  return WIDGETS.filter((d) => d.shown(st) && drawn(d.id, org) && !board.some((b) => b.id === d.id)).map((d) => ({
    id: d.id,
    name: d.label(st, org),
  }));
}

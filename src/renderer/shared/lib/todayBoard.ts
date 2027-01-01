// The stored page of «Σήμερα» as the screens see it, and every change of it.
//
// Purpose: `placedOf` (the widgets that show), `defaultPage` (the page of always as a layout), `pageNow` (what a press
//   starts from) and the pure changes: add, remove, size, move past what the user does not see, tiles, job kinds.
// Does NOT: run a command (the hooks do), draw, or drop an id, tile or kind it does not know: those stay where they are.
// Owner layer: renderer/shared/lib (pure). Why: «Σήμερα», Ρυθμίσεις › Σήμερα and the view cards must change the page the
//   same way, and a page may not import a page.
// Covering test: test/today-board.test.ts, test/today-layout.test.ts.
import type { Settings } from '../../../core/model/settings';
import type { TodayPage, TodayWidget, WidgetSize } from '../../../core/model/todayPage';
import { readTodayViews, type TodayView } from '../../../core/tableview/todayViews';
import { readTodayPage } from '../../../core/today/readPage';
import type { Command } from '../../../shared/commands';
import { sidesOf } from './functions';
import { isShown } from './shown';
import { WIDGETS, viewIdOf, viewWidgetId } from './todayWidgets';

/** A widget to draw. */
export interface PlacedWidget {
  id: string;
  size: WidgetSize;
  tiles?: string[];
}

/** The views of «Αναλύσεις» on «Σήμερα»; none with «Αναλύσεις» closed. */
const viewsOf = (st: Settings) => (isShown(st, 'analyses') ? readTodayViews(st.todayViews) : []);

/** The widgets of a page that show, in its order: known and open ones; a view is there when `todayViews` has it. */
export function placedOf(st: Settings, page: TodayPage): PlacedWidget[] {
  const views = viewsOf(st);
  return page.w.flatMap((w): PlacedWidget[] => {
    const view = viewIdOf(w.id);
    if (view !== null) {
      const v = views.find((x) => x.id === view);
      return v ? [{ id: w.id, size: v.wide ? 'l' : 'm' }] : [];
    }
    const def = WIDGETS.find((d) => d.id === w.id);
    if (!def?.shown(st)) return [];
    const size = w.size && def.sizes.includes(w.size) ? w.size : def.size;
    return [{ id: w.id, size, ...(def.tiles && w.tiles && { tiles: w.tiles }) }];
  });
}

/** The page with the views that have no place in it at its end (an older version or the window of views added them). */
function withViews(st: Settings, page: TodayPage): TodayPage {
  const more = viewsOf(st)
    .map((v) => ({ id: viewWidgetId(v.id) }))
    .filter((v) => !page.w.some((w) => w.id === v.id));
  return more.length ? { ...page, w: [...page.w, ...more] } : page;
}

/**
 * The page with no layout, written as one. It holds also the widgets that are closed now (they draw nothing), so opening
 * a function later brings its card back, as on the page with no layout. No tiles: the tiles stay the ones of always.
 */
export function defaultPage(st: Settings): TodayPage {
  // «Λήγουν» of the soldiers comes after «Κινήσεις», of the cadre before the card of the office above
  const cards =
    sidesOf(st) === 'c'
      ? ['away', 'kol', 'backs', 'ends', 'parent', 'moves']
      : ['away', 'kol', 'backs', 'parent', 'moves', 'ends'];
  const ids = ['do', 'now', 'jobs', ...viewsOf(st).map((v) => viewWidgetId(v.id)), 'endedToday', ...cards];
  return { w: ids.map((id) => ({ id })) };
}

/** The stored page, or null when the page is the one of always. */
export function storedPage(st: Settings): TodayPage | null {
  const page = readTodayPage(st.todayPage);
  return page && withViews(st, page);
}

/** What a press changes: the stored page, else the page of always. */
export const pageNow = (st: Settings): TodayPage => storedPage(st) ?? defaultPage(st);

/**
 * `key` one place before (-1) or after (1) its neighbour among `seen`; what is not seen keeps its place.
 * @returns the same list when there is no neighbour that way
 */
export function movePast<T extends string>(
  list: readonly T[],
  seen: readonly string[],
  key: T,
  by: -1 | 1,
): readonly T[] {
  const shown = list.filter((k) => seen.includes(k));
  const at = shown.indexOf(key);
  const other = at < 0 ? undefined : shown[at + by];
  return other === undefined ? list : dropAt(list, key, other);
}

/** `key` dragged onto `target`: before it when it comes from after it, else after it. */
export function dropAt<T extends string>(list: readonly T[], key: T, target: T): readonly T[] {
  const from = list.indexOf(key);
  const to = list.indexOf(target);
  if (from < 0 || to < 0 || from === to) return list;
  const next = list.filter((k) => k !== key);
  next.splice(to, 0, key);
  return next;
}

/** The page with its widgets in the order of `ids`. */
const inOrder = (page: TodayPage, ids: readonly string[]): TodayPage => ({
  ...page,
  w: ids.flatMap((id) => page.w.filter((w) => w.id === id)),
});
const idsOf = (page: TodayPage): string[] => page.w.map((w) => w.id);

/** One place earlier or later among the widgets the user sees. */
export const movedWidget = (page: TodayPage, seen: readonly string[], id: string, by: -1 | 1): TodayPage =>
  inOrder(page, movePast(idsOf(page), seen, id, by));

export const droppedWidget = (page: TodayPage, id: string, target: string): TodayPage =>
  inOrder(page, dropAt(idsOf(page), id, target));

export const removedWidget = (page: TodayPage, id: string): TodayPage => ({
  ...page,
  w: page.w.filter((w) => w.id !== id),
});

/** The widget goes to the end of the page. */
export const addedWidget = (page: TodayPage, id: string): TodayPage => ({
  ...page,
  w: [...page.w.filter((w) => w.id !== id), { id }],
});

const changed = (page: TodayPage, id: string, patch: Partial<TodayWidget>): TodayPage => ({
  ...page,
  w: page.w.map((w) => (w.id === id ? { ...w, ...patch } : w)),
});

export const sizedWidget = (page: TodayPage, id: string, size: WidgetSize): TodayPage => changed(page, id, { size });

export const withTiles = (page: TodayPage, id: string, tiles: readonly string[]): TodayPage =>
  changed(page, id, { tiles: [...tiles] });

/** A job kind switched on or off; the kinds this version does not know stay as they are. */
export function withJobKind(page: TodayPage, kind: string, on: boolean): TodayPage {
  const { offJobs = [], ...rest } = page;
  const off = on ? offJobs.filter((k) => k !== kind) : [...offJobs.filter((k) => k !== kind), kind];
  return { ...rest, ...(off.length && { offJobs: off }) };
}

/** The one command of a press: the page, and the views when the press changes them too. */
export const layoutCmd = (page: TodayPage | undefined, text: string, todayViews?: TodayView[]): Command => ({
  t: 'setSettings',
  settings: { todayPage: page, ...(todayViews && { todayViews }) },
  text,
});

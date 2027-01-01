// The layout of «Σήμερα» from the stored page: which widgets are drawn, and which jobs the switches hide.
//
// Purpose: `layoutOf` (null = no stored page: the page as always), `splitJobs` (the job kinds that are off) and
//   `hiddenUrgent` (hidden jobs that must still be said).
// Does NOT: draw (ui/WidgetPage.tsx), store anything or know how a widget looks.
// Owner layer: renderer/pages/today (pure). Why: a hidden widget or kind must never hide work that cannot wait.
// Covering test: test/today-layout.test.ts.
import type { Settings } from '../../../../core/model/settings';
import type { TodayPage, WidgetSize } from '../../../../core/model/todayPage';
import { readTodayViews } from '../../../../core/tableview/todayViews';
import { readTodayPage } from '../../../../core/today/readPage';
import { isShown } from '../../../shared/lib/shown';
import { WIDGETS, isKeepKind, viewIdOf, viewWidgetId } from '../../../shared/lib/todayWidgets';

/** A widget to draw. */
export interface PlacedWidget {
  id: string;
  size: WidgetSize;
  tiles?: string[];
}

/**
 * The widgets of the stored page in its order: the known and shown ones, and the views of `todayViews` (which decides
 * that a view is there and how wide it is). A view with no place in the page comes last (an older version added it).
 * @returns null when there is no stored page
 * @see test/today-layout.test.ts
 */
export function layoutOf(st: Settings): PlacedWidget[] | null {
  const page = readTodayPage(st.todayPage);
  if (!page) return null;
  const views = isShown(st, 'analyses') ? readTodayViews(st.todayViews) : [];
  const viewAt = (id: string): PlacedWidget[] => {
    const v = views.find((x) => x.id === id);
    return v ? [{ id: viewWidgetId(id), size: v.wide ? 'l' : 'm' }] : [];
  };
  const placed = page.w.flatMap((w): PlacedWidget[] => {
    const view = viewIdOf(w.id);
    if (view !== null) return viewAt(view);
    const def = WIDGETS.find((d) => d.id === w.id);
    if (!def || !def.shown(st)) return [];
    const size = w.size && def.sizes.includes(w.size) ? w.size : def.size;
    return [{ id: w.id, size, ...(def.tiles && w.tiles && { tiles: w.tiles }) }];
  });
  const unplaced = views.filter((v) => !page.w.some((w) => w.id === viewWidgetId(v.id)));
  return [...placed, ...unplaced.flatMap((v) => viewAt(v.id))];
}

const isOff = (page: TodayPage | null, kind: string): boolean => !!page?.offJobs?.includes(kind) && !isKeepKind(kind);

/** The jobs (or done lines) the list shows, and those of a kind that is off. */
export function splitJobs<T extends { kind: string }>(
  jobs: readonly T[],
  page: TodayPage | null,
): { shown: T[]; hidden: T[] } {
  return {
    shown: jobs.filter((j) => !isOff(page, j.kind)),
    hidden: jobs.filter((j) => isOff(page, j.kind)),
  };
}

/**
 * The jobs the user does not see in the list but must hear of: hidden (kind off, or no list on the page) and either
 * urgent or work another office waits for.
 * @param hasList - the widget `jobs` is on the page
 */
export function hiddenUrgent<T extends { kind: string; urgent?: boolean }>(
  jobs: readonly T[],
  page: TodayPage | null,
  hasList: boolean,
): T[] {
  return jobs.filter((j) => (!hasList || isOff(page, j.kind)) && (j.urgent || isKeepKind(j.kind)));
}

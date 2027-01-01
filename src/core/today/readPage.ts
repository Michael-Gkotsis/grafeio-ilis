// Reads `Settings.todayPage`.
//
// Purpose: `readTodayPage` (never throws): junk and repeats go, ids, tiles and job kinds that this version does not know
//   STAY (a newer version wrote them, and they must survive a save by this version).
// Does NOT: decide what is drawn (renderer/pages/today/model/layout.ts).
// Owner layer: core/today (pure).
// Why: the setting may hold what a newer version or a broken file wrote; the screen must still open.
// Covering test: test/today-layout.test.ts.
import type { TodayPage, TodayWidget, WidgetSize } from '../model/todayPage';

export type { TodayPage, TodayWidget, WidgetSize } from '../model/todayPage';

const MAX_WIDGETS = 60;
const MAX_TILES = 30;
const MAX_OFF = 60;

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const isSize = (x: unknown): x is WidgetSize => x === 's' || x === 'm' || x === 'l';

/** The non-empty strings of a list, each once, at most `max`. */
const words = (x: unknown, max: number): string[] =>
  Array.isArray(x) ? [...new Set(x.filter((v): v is string => typeof v === 'string' && v !== ''))].slice(0, max) : [];

function widgetOf(x: unknown): TodayWidget | null {
  if (!isObj(x) || typeof x.id !== 'string' || !x.id) return null;
  return {
    id: x.id,
    ...(isSize(x.size) && { size: x.size }),
    ...(Array.isArray(x.tiles) && { tiles: words(x.tiles, MAX_TILES) }),
  };
}

/**
 * @returns null when there is no object with a list `w` (the page of always); `w: []` is an empty page
 */
export function readTodayPage(x: unknown): TodayPage | null {
  if (!isObj(x) || !Array.isArray(x.w)) return null;
  const seen = new Set<string>();
  const w = x.w.reduce<TodayWidget[]>((list, v) => {
    const one = widgetOf(v);
    if (!one || seen.has(one.id) || list.length >= MAX_WIDGETS) return list;
    seen.add(one.id);
    list.push(one);
    return list;
  }, []);
  const off = words(x.offJobs, MAX_OFF);
  return { w, ...(off.length && { offJobs: off }) };
}

// The seats of the calendar that count: from today on, only those of the set of services in force.
//
// Purpose: `dayGuards` (one day) and `liveGuards` (the whole calendar) leave out, from today on, the seats of another set
//   (ΣΒΕΝ, ΣΠΕΝ, own). The rules, the fill and the counts read through them.
// Does NOT: delete or move anything. The seats stay in `guards`, and count again when the user goes back to that set. Past days
//   keep every seat (history). Commands that empty seats (leave, delete, move) still read `s.guards`.
// Owner layer: core/duty; imports only core/model and core/lib (posts.ts imports it).
// Why: after «ΣΒΕΝ → ΣΠΕΝ» the hidden seats still blocked their people (rest, second duty) and counted in the totals.
// Covering test: test/set-switch-seats.test.ts.
import { type ISODate, today } from '../lib/dates';
import { buildPosts } from '../model/blocks';
import type { Settings } from '../model/settings';
import { blocksOf, dutyStartOf, phaseBlocks } from '../model/settingsAccess';
import type { Guards } from '../model/dutyRules';
import type { AppState } from '../model/state';

const NONE: ReadonlySet<string> = new Set();
const foreignIdx = new WeakMap<Settings, ReadonlySet<string>>();

// Seat keys of the other sets that no service of the set in force has (also not a hidden, deleted or versioned one). A key
// that no set knows is not here: it keeps counting.
function foreignKeys(settings: Settings): ReadonlySet<string> {
  let keys = foreignIdx.get(settings);
  if (!keys) {
    const start = dutyStartOf(settings);
    const mine = new Set(buildPosts(blocksOf(settings) || settings.blocks, start).map((p) => p.k));
    const other = phaseBlocks(settings).flatMap(([, blocks]) => buildPosts(blocks, start).map((p) => p.k));
    const set = new Set(other.filter((k) => !mine.has(k)));
    keys = set.size ? set : NONE;
    foreignIdx.set(settings, keys);
  }
  return keys;
}

type Day = Record<string, number>;
const dayIdx = new WeakMap<Day, { keys: ReadonlySet<string>; out: Day }>();

// The day without the foreign soldier seats, or the day itself. A cadre seat stays: the cadre schedule counts it anyway.
function withoutForeign(g: Day, keys: ReadonlySet<string>): Day {
  const hit = dayIdx.get(g);
  if (hit && hit.keys === keys) return hit.out;
  const hidden = (k: string) => keys.has(k) && g[k] > 0;
  const out = Object.keys(g).some(hidden) ? Object.fromEntries(Object.entries(g).filter(([k]) => !hidden(k))) : g;
  dayIdx.set(g, { keys, out });
  return out;
}

/** The seats of one day that count (key → person); the day object of `s.guards` itself when nothing is left out. */
export function dayGuards(s: Pick<AppState, 'guards' | 'settings'>, d: ISODate): Day | undefined {
  const g = s.guards[d];
  if (!g) return g;
  const keys = foreignKeys(s.settings);
  if (!keys.size) return g;
  const out = withoutForeign(g, keys);
  return out !== g && d >= today() ? out : g;
}

const allIdx = new WeakMap<Guards, { keys: ReadonlySet<string>; day: ISODate; out: Guards }>();

/**
 * The calendar as the rules see it. It is `s.guards` itself when nothing is left out, and the same object for the same
 * guards, settings and day, so the caches keyed by it stay good.
 */
export function liveGuards(s: Pick<AppState, 'guards' | 'settings'>): Guards {
  const keys = foreignKeys(s.settings);
  if (!keys.size) return s.guards;
  const day = today();
  const hit = allIdx.get(s.guards);
  if (hit && hit.keys === keys && hit.day === day) return hit.out;
  let out = s.guards;
  for (const d in s.guards) {
    if (d < day) continue;
    const live = withoutForeign(s.guards[d], keys);
    if (live === s.guards[d]) continue;
    if (out === s.guards) out = { ...s.guards };
    out[d] = live;
  }
  allIdx.set(s.guards, { keys, day, out });
  return out;
}

/**
 * The calendar with the counted seats of one day replaced by `seats` (what `dayGuards` gave, filled). The seats that
 * were left out stay as they are.
 */
export function withDay(s: Pick<AppState, 'guards' | 'settings'>, d: ISODate, seats: Record<string, number>): Guards {
  const live = dayGuards(s, d) || {};
  const kept = Object.fromEntries(Object.entries(s.guards[d] || {}).filter(([k]) => !(k in live)));
  return { ...s.guards, [d]: { ...kept, ...seats } };
}

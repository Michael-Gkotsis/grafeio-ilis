// Services only for the cadre: which posts they are, and the shape of what fills them.
//
// Purpose: `cadreOnlyOf` (the posts of the services with `BlockDef.who = 'cadre'` of the form that applies now, with their
//   group), `cadreOnlyAll` (also the hidden ones and those of the other form, for the history), and the types
//   `CadreOnly`, `CadreSeatFill` and `CadreFiller` that the auto-fill of a day uses.
// Does NOT: fill the posts (core/cadre/dutyFill.ts does, with the rules of the cadre schedule) or write them
//   (the commands `autofill`, `autofillRange`, `setCadreDuties`).
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: @decision Michael 24/11: «Μόνο στελέχη»: such a service is filled only with members of its group, never by the
//   auto-fill of the soldiers. The filler of the cadre is given to `fillDay` by the caller, because core/cadre depends on
//   core/duty (no import the other way, no module variable).
// Covering test: test/cadre-service.test.ts.
import type { ISODate } from '../lib/dates';
import type { Settings } from '../model/settings';
import { blocksOf, everyBlock } from '../model/settingsAccess';
import type { AppState } from '../model/state';
import type { Post } from '../model/duty';
import { postsOf, postsOn } from './posts';

/** A post that only the cadre takes: the group of the cadre schedule, the service it counts as, and its label. */
export interface CadreOnly {
  group: string;
  as?: string;
  label: string;
}

/** What the cadre filler gives back for one day: who goes in which post, which posts stay empty, who goes in as «+1». */
export interface CadreSeatFill {
  put: { k: string; cid: string }[];
  empty: { k: string; group: string }[];
  extra: { k: string; cid: string }[];
}

/** Fills the cadre-only posts of one day (core/cadre/dutyFill.ts `fillSeats`). */
export type CadreFiller = (s: AppState, date: ISODate) => CadreSeatFill;

const cache = new WeakMap<Settings, Map<string, CadreOnly>>();
const NONE = new Map<string, CadreOnly>();

/** The cadre-only posts (key → group), of the form that applies now. Empty when no active service is «Μόνο στελέχη». */
export function cadreOnlyOf(st: Settings): Map<string, CadreOnly> {
  let m = cache.get(st);
  if (m) return m;
  const bl = blocksOf(st) || [];
  if (!bl.some((b) => b.who === 'cadre' && !b.hidden)) m = NONE;
  else {
    m = new Map();
    for (const p of postsOf(st)) {
      const b = bl.find((x) => x.id === p.block);
      if (b?.who === 'cadre')
        m.set(p.k, { group: b.cadreGroup || '', ...(b.cadreAs ? { as: b.cadreAs } : {}), label: p.label });
    }
  }
  cache.set(st, m);
  return m;
}

const allCache = new WeakMap<Settings, Map<string, CadreOnly>>();

/**
 * For the history (check 25/11): also the «Μόνο στελέχη» posts that are not filled today, i.e. hidden or of the other
 * form (ΣΒΕΝ ↔ ΣΠΕΝ). The duties done on them stay as the service of the cadre schedule (e.g. ΑΥΔΜ). The posts of the
 * form that applies come first; a key that is a soldiers' post today is left out. Only for the link post ↔ schedule
 * (core/cadre/seatLink.ts), never for the fill.
 */
export function cadreOnlyAll(st: Settings): Map<string, CadreOnly> {
  let m = allCache.get(st);
  if (m) return m;
  const all = everyBlock(st).filter((b) => b.who === 'cadre');
  if (!all.length) m = NONE;
  else {
    m = new Map(cadreOnlyOf(st));
    const livePosts = new Set(postsOf(st).map((p) => p.k));
    for (const b of all)
      for (const p of b.posts)
        if (!m.has(p.k) && !livePosts.has(p.k))
          m.set(p.k, { group: b.cadreGroup || '', ...(b.cadreAs ? { as: b.cadreAs } : {}), label: p.label });
  }
  allCache.set(st, m);
  return m;
}

/**
 * The posts the soldiers' auto-fill may use: all of them, without the «Μόνο στελέχη» ones. With `day`: only the duties
 * in force that day (BlockDef.from/to).
 */
export const soldierPosts = (st: Settings, day?: ISODate): Post[] => {
  const all = day ? postsOn(st, day) : postsOf(st);
  const co = cadreOnlyOf(st);
  return co.size ? all.filter((x) => !co.has(x.k)) : all;
};
/** The «Μόνο στελέχη» posts of the duties in force on `day` (all of `cadreOnlyOf` when no duty has dates). */
export const cadreOnlyOn = (st: Settings, day: ISODate): Map<string, CadreOnly> => {
  const co = cadreOnlyOf(st);
  const dayPosts = postsOn(st, day);
  return dayPosts === postsOf(st) ? co : new Map([...co].filter(([k]) => dayPosts.some((x) => x.k === k)));
};

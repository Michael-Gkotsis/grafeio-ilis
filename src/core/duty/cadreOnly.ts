// Services only for the cadre: which posts they are, and the shape of what fills them.
//
// Purpose: `cadreOnlyOf` (the posts of the services with `BlockDef.who = 'cadre'` of the form that applies now, with their
//   group), and the types `CadreOnly`, `CadreSeatFill` and `CadreFiller` that the auto-fill of a day uses.
// Does NOT: fill the posts (core/cadre/dutyFill.ts does, with the rules of the cadre schedule) or write them
//   (the commands `autofill`, `autofillRange`, `setCadreDuties`).
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: @decision Michael 24/11: «Μόνο στελέχη»: such a service is filled only with members of its group, never by the
//   auto-fill of the soldiers. The filler of the cadre is given to `fillDay` by the caller, because core/cadre depends on
//   core/duty (no import the other way, no module variable).
// Covering test: test/cadre-service.test.ts.
import type { ISODate } from '../lib/dates';
import type { Settings } from '../model/settings';
import { blocksOf } from '../model/settingsAccess';
import type { AppState } from '../model/state';
import type { Post } from '../model/duty';
import { postsOf } from './posts';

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

/** The posts the soldiers' auto-fill may use: all of them, without the «Μόνο στελέχη» ones. */
export const soldierPosts = (st: Settings): Post[] => {
  const co = cadreOnlyOf(st);
  return co.size ? postsOf(st).filter((x) => !co.has(x.k)) : postsOf(st);
};

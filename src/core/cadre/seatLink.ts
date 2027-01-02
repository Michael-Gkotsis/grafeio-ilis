// The two-way link between a «Μόνο στελέχη» post and a service of the cadre schedule.
//
// Purpose: `linkedSvc` (the schedule service a «Μόνο στελέχη» post counts as) and `syncLinked` (keeps the post of the soldiers
//   and the entry of the cadre schedule in step: a member put on the post joins the schedule with that service; the service put
//   in the schedule fills the empty post; removing one side removes the other).
// Does NOT: change the settings, count anything, or say who may do a duty.
// Owner layer: core/cadre (pure: no fs, no Electron, no React). `apply` in core/commands calls `syncLinked` after every command.
// Why: Michael 24/11 «Μόνο στελέχη» ↔ υπηρεσία στελεχών. The schedule entry carries `via` = the key of the post; the other
//   counts (ΗΔ, ΗΚΑΙ, exemptions) read only the schedule, so the pair is counted once.
// Covering test: test/cadre-seat-link.test.ts.
import type { ISODate } from '../lib/dates';
import type { Cadre, CadreDuty, CadreService } from '../model/cadreRecord';
import type { Settings } from '../model/settings';
import type { AppState } from '../model/state';
import { cadreOnlyAll, cadreOnlyOf, cadreOnlyOn } from '../duty/cadreOnly';
import { cadreOf, nextCadrePid } from '../duty/indexes';
import { dutyCfgOf } from './dutyCfg';

const NO_DUTIES: CadreDuty[] = [];
const ISO = /^\d{4}-\d{2}-\d{2}$/;

/**
 * The service of the cadre schedule that the «Μόνο στελέχη» post `k` counts as («Αντιστοιχεί στην υπηρεσία στελεχών», else the
 * first service of the group). `undefined` for any other post. A hidden post or one of the other form counts too
 * (`cadreOnlyAll`, check 25/11): the duties done there stay as the schedule service.
 * @decision Michael 24/11: the link goes both ways.
 */
export function linkedSvc(st: Settings, k: string): CadreService | undefined {
  const o = k ? cadreOnlyAll(st).get(k) : undefined;
  if (!o) return undefined;
  const g = dutyCfgOf(st).groups.find((x) => x.id === o.group);
  return g?.services.find((x) => x.id === o.as) || g?.services[0];
}

/** The state being brought in step: the posts, the cadre list (a member may get a `pid`) and the schedule. */
interface Work {
  guards: AppState['guards'];
  cadreList: Cadre[];
  list: CadreDuty[];
}
const cadreAt = (w: Work, d: ISODate, k: string): Cadre | undefined => {
  const pid = w.guards[d]?.[k];
  return pid != null && pid < 0 ? cadreOf({ cadreList: w.cadreList }, pid) : undefined;
};
/** Replaces or removes schedule entries (`f` returns the same entry when nothing changes, `null` to remove it). */
const setList = (w: Work, f: (x: CadreDuty) => CadreDuty | null) => {
  const a: CadreDuty[] = [];
  let ch = false;
  for (const x of w.list) {
    const y = f(x);
    if (y !== x) ch = true;
    if (y) a.push(y);
  }
  if (ch) w.list = a;
};
/** 1) A schedule entry with `via` was deleted: the member leaves the post too. */
function dropPosts(w: Work, was0: CadreDuty[], list0: CadreDuty[]) {
  const have = new Set(list0.map((x) => x.id));
  for (const x of was0) {
    if (!x.via || have.has(x.id) || cadreAt(w, x.date, x.via)?.id !== x.cid) continue;
    const g = { ...(w.guards[x.date] || {}) };
    delete g[x.via];
    w.guards = { ...w.guards, [x.date]: g };
  }
}
/** 2) A post that changed: the same change in the schedule. */
function postsToSchedule(w: Work, prev: AppState, next: AppState, full: boolean, newId: () => string) {
  const dates = new Set<ISODate>();
  for (const d of Object.keys(w.guards)) if (full || w.guards[d] !== prev.guards[d]) dates.add(d);
  for (const d of Object.keys(prev.guards)) if (!w.guards[d]) dates.add(d);
  for (const d of dates) {
    for (const k of cadreOnlyAll(next.settings).keys()) {
      const v = linkedSvc(next.settings, k);
      const c = v ? cadreAt(w, d, k) : undefined;
      const pb = prev.guards[d]?.[k];
      const before = pb != null && pb < 0 ? cadreOf({ cadreList: prev.cadreList }, pb) : undefined;
      if (before && (!c || c.id !== before.id))
        setList(w, (x) => (x.date === d && x.cid === before.id && x.via === k ? null : x));
      if (!v || !c) continue;
      const hit = w.list.find((x) => x.date === d && x.cid === c.id && x.svc === v.id);
      if (!hit) w.list = [...w.list, { id: 'd' + newId(), date: d, svc: v.id, cid: c.id, via: k }];
      else if (hit.via !== k) setList(w, (x) => (x === hit ? { ...x, via: k } : x));
    }
  }
}
/** 3) An entry put in the schedule for a service tied to a post: the post is filled (the first empty one, else it stays only in the schedule). */
function scheduleToPosts(w: Work, next: AppState, was: Set<CadreDuty>) {
  const posts = new Map<string, string[]>();
  for (const k of cadreOnlyOf(next.settings).keys()) {
    const v = linkedSvc(next.settings, k);
    if (v) posts.set(v.id, [...(posts.get(v.id) || []), k]);
  }
  for (const x of [...w.list]) {
    if (x.via || was.has(x) || !posts.has(x.svc) || !ISO.test(x.date)) continue;
    const live = cadreOnlyOn(next.settings, x.date);
    const ks = (posts.get(x.svc) as string[]).filter((k) => live.has(k));
    const mine = ks.find((k) => cadreAt(w, x.date, k)?.id === x.cid);
    const k = mine || ks.find((q) => w.guards[x.date]?.[q] == null);
    if (!k) continue;
    if (!mine) {
      const cd = w.cadreList.find((y) => y.id === x.cid);
      if (!cd) continue;
      let pid = cd.pid;
      if (pid == null) {
        pid = nextCadrePid(w.cadreList, next.gone); // not the number of a deleted member (core/people/personDelete.ts)
        const withPid = { ...cd, pid };
        w.cadreList = w.cadreList.map((y) => (y === cd ? withPid : y));
      }
      w.guards = { ...w.guards, [x.date]: { ...(w.guards[x.date] || {}), [k]: pid } };
    }
    setList(w, (y) => (y === x ? { ...y, via: k } : y));
  }
}

/**
 * Brings the posts of the soldiers (`guards`) and the cadre schedule (`cadreDuties`) in step after a command.
 * `prev` is the state before the command, `next` the state after it, `newId` makes the id of a new schedule entry.
 * Returns `next` itself when nothing needs to change.
 */
export function syncLinked(prev: AppState, next: AppState, newId: () => string): AppState {
  // all the «Μόνο στελέχη» posts (also hidden / of the other form) for what was done; scheduleToPosts fills only the live ones
  const coAll = cadreOnlyAll(next.settings);
  const was0 = prev.cadreDuties || NO_DUTIES;
  const list0 = next.cadreDuties || NO_DUTIES;
  if (!coAll.size && !list0.some((x) => x.via)) return next;
  if (prev.guards === next.guards && was0 === list0 && prev.settings === next.settings) return next;
  const w: Work = { guards: next.guards, cadreList: next.cadreList, list: list0 };
  const full = prev.settings !== next.settings;
  dropPosts(w, was0, list0);
  postsToSchedule(w, prev, next, full, newId);
  // after a change of the settings: entries that have no post any more (the service of the post changed, or it is no longer «Μόνο στελέχη»)
  if (full)
    setList(w, (x) =>
      x.via && (linkedSvc(next.settings, x.via)?.id !== x.svc || cadreAt(w, x.date, x.via)?.id !== x.cid) ? null : x,
    );
  scheduleToPosts(w, next, new Set(was0));
  if (w.guards === next.guards && w.cadreList === next.cadreList && w.list === list0) return next;
  return {
    ...next,
    ...(w.guards !== next.guards ? { guards: w.guards } : {}),
    ...(w.cadreList !== next.cadreList ? { cadreList: w.cadreList } : {}),
    ...(w.list !== list0 ? { cadreDuties: w.list } : {}),
  };
}

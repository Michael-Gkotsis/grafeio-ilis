// Duty posts of the current form and of all forms, the post of a person on a day, and the time span of a post.
//
// Purpose: `postsOf` / `allPosts` / `postBy` (post lists and the lookup by key), `slotSpans` / `postSpan` (start and
//   end of a post in minutes), `isFixed` / `fixedIds` (the permanent person of a post), `postOf` (the post someone holds on a
//   day), `personPostsOn` (the posts of a person on a day), `postsOn` / `stateOn` (only the services in their days, main
//   #433).
// Does NOT: import from core/outs: core/outs imports this file (returns.ts uses `postOf`, weekend.ts uses `postOf` and
//   `postSpan`).
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core; low layer, no dependency on
//   statuses or outs.
// Why: The three post lists and the day index are caches keyed by the settings or guards object. They live next to the
//   functions that fill them, one instance each.
// Covering tests: test/rules.test.ts, test/rotation.test.ts, test/leave-hours.test.ts, test/golden-outputs.test.ts,
//   test/service-dates.test.ts.
import { dayGuards } from './liveGuards';
import type { ISODate } from '../lib/dates';
import { buildPosts } from '../model/blocks';
import type { BlockDef, DutyKind, Phase, Post, StayDef } from '../model/duty';
import type { Settings } from '../model/settings';
import { blockOn, blocksOf, dutyStartOf, everyBlock, withBlocks } from '../model/settingsAccess';
import type { AppState } from '../model/state';

const postsIdx = new WeakMap<Settings['blocks'], { start: string; p: Post[] }>();

/** Posts of the form in force now (ΣΒΕΝ, ΣΠΕΝ or the user's own), without the removed ones. */
export function postsOf(settings: Settings): Post[] {
  const blocks = blocksOf(settings) || settings.blocks;
  const start = dutyStartOf(settings);
  let c = postsIdx.get(blocks);
  if (!c || c.start !== start) {
    c = {
      start,
      p: buildPosts(
        blocks.filter((b) => !b.hidden),
        start,
      ).filter((x) => !x.hidden),
    };
    postsIdx.set(blocks, c);
  }
  return c.p;
}

// Caches like postsIdx: whether a form has dated duties, and the posts of each set of duties out of their days.
const datedIdx = new WeakMap<Settings['blocks'], boolean>();
const postsDayIdx = new WeakMap<Post[], Map<string, Post[]>>();

/**
 * Posts of one day: the duties in force that day (BlockDef.from/to). With no dates on any duty it is exactly `postsOf`
 * (the same array, no cost): the month fill calls it once per day. What has no day stays on `postsOf`.
 * @decision Michael 1/12: «Πότε ισχύει: Από–έως».
 * @see test/service-dates.test.ts
 */
export function postsOn(settings: Settings, day: ISODate): Post[] {
  const all = postsOf(settings);
  const blocks = blocksOf(settings) || settings.blocks;
  let dated = datedIdx.get(blocks);
  if (dated === undefined) {
    dated = blocks.some((b) => b.from || b.to);
    datedIdx.set(blocks, dated);
  }
  if (!dated) return all;
  const off = blocks
    .filter((b) => !blockOn(b, day))
    .map((b) => b.id)
    .join(',');
  if (!off) return all;
  let m = postsDayIdx.get(all);
  if (!m) {
    m = new Map();
    postsDayIdx.set(all, m);
  }
  let p = m.get(off);
  if (!p) {
    const gone = new Set(off.split(','));
    p = all.filter((x) => !gone.has(x.block));
    m.set(off, p);
  }
  return p;
}

/** The settings that `stateOn` made, with the seat alias of the form they were made for. */
const aliasIdx = new WeakMap<Settings, { phase: Phase; alias: Map<string, string> }>();

/** Seat key of a new version → seat key of the first version at the same place (`stateOn` moves the people to them). */
function versionAlias(list: BlockDef[]): Map<string, string> {
  const alias = new Map<string, string>();
  for (const v of list) {
    const first = v.of ? list.find((b) => b.id === v.of) : undefined;
    if (!first) continue;
    for (const [i, p] of v.posts.slice(0, first.posts.length).entries())
      if (p.k !== first.posts[i].k) alias.set(p.k, first.posts[i].k);
  }
  return alias;
}

/**
 * The seats of a new version of a service (`BlockDef.of`) as the form of a day reads them: key of the seat in the new
 * version → key of the seat at the same place in the first version. Only the first seats have one: the extra seats of a
 * newer version keep their own keys (`stateOn`). Empty when the form has no version (the usual case).
 * @param settings the settings of the app, or of a state that `stateOn` made (the versions are gone from its duties,
 *   but it remembers the alias)
 * @see test/cell-map-versions.test.ts
 */
export function seatAlias(settings: Settings, phase: Phase): Map<string, string> {
  const made = aliasIdx.get(settings);
  if (made?.phase === phase) return made.alias;
  const list = blocksOf(settings, phase);
  return list?.some((b) => b.of) ? versionAlias(list) : new Map();
}

/**
 * The state as the form of one day (ΦΡΟΥΡΑ) sees it: a duty out of its days = inactive (not on the form); the version
 * in force (BlockDef.of) takes the place of the first one with the post keys of the first one, so that it falls in the
 * boxes of the template, and the duties of the day move to the same keys. Without dates it returns the same state.
 * @see test/service-dates.test.ts
 */
export function stateOn(s: AppState, phase: Phase, day: ISODate): AppState {
  const list = blocksOf(s.settings, phase) || [];
  if (!list.some((b) => b.from || b.to)) return s;
  const guards = { ...(s.guards[day] || {}) };
  let moved = false;
  const out = list
    .filter((b) => !b.of)
    .map((b): BlockDef => {
      if (b.gone) return b;
      const act = list.find((x) => (x.of || x.id) === b.id && blockOn(x, day));
      if (act === b) return b;
      if (!act) {
        const { keep: _k, ...r } = b;
        return { ...r, hidden: true };
      }
      for (const [i, p] of act.posts.slice(0, b.posts.length).entries()) {
        if (guards[p.k] == null) continue;
        guards[b.posts[i].k] = guards[p.k];
        delete guards[p.k];
        moved = true;
      }
      const { of: _o, ...r } = act;
      return { ...r, id: b.id, posts: act.posts.map((p, i) => (b.posts[i] ? { ...p, k: b.posts[i].k } : p)) };
    });
  const settings = withBlocks(s.settings, phase, out);
  aliasIdx.set(settings, { phase, alias: versionAlias(list) });
  return { ...s, settings, guards: moved ? { ...s.guards, [day]: guards } : s.guards };
}

const allIdx = new WeakMap<Settings, Post[]>();

/** All the posts that ever existed (of all forms, and the removed ones): for the history and the duty check. */
export function allPosts(settings: Settings): Post[] {
  let p = allIdx.get(settings);
  if (!p) {
    const seen = new Set<string>();
    p = [];
    for (const x of [...postsOf(settings), ...buildPosts(everyBlock(settings), dutyStartOf(settings))])
      if (!seen.has(x.k)) {
        seen.add(x.k);
        p.push(x);
      }
    allIdx.set(settings, p);
  }
  return p;
}

const postKeyIdx = new WeakMap<Settings, Map<string, Post>>();

/** A post by its key, through an index: it is called for every duty of the calendar (totals, «Γιατί αυτός;»). */
export const postBy = (s: AppState, k: string): Post | undefined => {
  let m = postKeyIdx.get(s.settings);
  if (!m) {
    m = new Map(allPosts(s.settings).map((p) => [p.k, p]));
    postKeyIdx.set(s.settings, m);
  }
  return m.get(k);
};

/** The part of a post that the time rules read: armed or not, kind, own duty id, shifts, hours and the cycle start. */
export type DutyPost = {
  armed: boolean;
  kind?: DutyKind;
  block?: string;
  slots?: string[] | null;
  hrs?: string;
  cyc?: number;
  /** «Ίδια άτομα» of its duty: the change hour counts in the leave checks (main #526). */
  stay?: StayDef;
};

const spanIdx = new WeakMap<object, { start: number | null; end: number | null }>();

const timesIn = (txt: string) => [...txt.matchAll(/(\d{1,2}):(\d{2})/g)].map((m) => +m[1] * 60 + +m[2]);

const slotIdx = new WeakMap<object, { start: number; end: number }[]>();

/**
 * The time of each shift of a post (`post.slots`), in the same minutes as `postSpan`: from the midnight of the duty
 * day, +1440 after midnight (armed services per number, armed.ts). A post without shifts: [].
 * The duty day runs from the start of the cycle (`settings.dutyStart`, e.g. 14:00) to the same time the next day.
 */
export function slotSpans(post: DutyPost): { start: number; end: number }[] {
  let r = slotIdx.get(post);
  if (r) return r;
  r = [];
  if (post.slots && post.slots.length) {
    // a shift that starts before the start of the cycle belongs to the next day (e.g. cycle 14:00, shifts from 06:00)
    let day = post.cyc != null && (timesIn(post.slots[0])[0] ?? 1440) < post.cyc ? 1440 : 0,
      prev = -1;
    for (const sl of post.slots) {
      const [a, b] = timesIn(sl);
      if (a == null || b == null) continue;
      if (a < prev) day += 1440;
      prev = a;
      r.push({ start: a + day, end: b + day + (b <= a ? 1440 : 0) });
    }
  }
  slotIdx.set(post, r);
  return r;
}

const twoIdx = new WeakMap<object, { start: number; end: number }[] | null>();

/**
 * The hours of a post in minutes from the midnight of the duty day, for the two duties of a unit: the shifts, else the
 * hours of the post (before the start of the cycle = next day). null = unknown hours.
 * @see test/unit-duties.test.ts
 */
export function twoSpans(post: Post): { start: number; end: number }[] | null {
  const c = twoIdx.get(post);
  if (c !== undefined) return c;
  let r: { start: number; end: number }[] | null = slotSpans(post);
  if (!r.length) {
    r = null;
    if (post.hrs) {
      const [a, b] = timesIn(post.hrs);
      if (a != null && b != null) {
        const d = a < (post.cyc ?? 0) ? 1440 : 0;
        r = [{ start: a + d, end: b + d + (b <= a ? 1440 : 0) }];
      }
    }
  }
  twoIdx.set(post, r);
  return r;
}

/**
 * When a post starts and ends, in minutes from the midnight of the duty day: from the shifts (14:00-16:00, 22:00-00:00,
 * 06:00-08:00 -> 14:00 to 08:00 of the next day) or from the hours of the post («14:00 → 14:00»). null = unknown
 * (μαγειρεία «ημέρα», ΤΑΕ without hours).
 * @decision Michael 13/10: hours in the leaves.
 */
export function postSpan(post: DutyPost): { start: number | null; end: number | null } {
  let r = spanIdx.get(post);
  if (r) return r;
  r = { start: null, end: null };
  const sp = slotSpans(post);
  if (sp.length) {
    r.start = sp[0].start;
    r.end = sp[sp.length - 1].end;
  } else if (post.hrs) {
    const [a, b] = timesIn(post.hrs);
    if (a != null) {
      r.start = a;
      if (b != null) r.end = b + (b <= a ? 1440 : 0);
    }
  }
  spanIdx.set(post, r);
  return r;
}

/**
 * The permanent person of a post (Λ/Υ, Δ/Υ and, from 24/11, every post of every service): enters by himself every day,
 * without rest rules and without the fairness order.
 */
export const isFixed = (s: AppState, pid: number, k?: string | null) => !!k && s.settings.fixed?.[k] === pid;

/**
 * The person ids of the permanent persons. Only posts that exist in the form in force count: a forgotten entry of another form
 * or of a deleted post does not take anybody out of the order.
 */
export const fixedIds = (s: AppState) => {
  const out = new Set<number>();
  const f = s.settings.fixed;
  if (!f) return out;
  const live = new Set(postsOf(s.settings).map((x) => x.k));
  for (const [k, v] of Object.entries(f)) if (v && live.has(k)) out.add(v);
  return out;
};

const dayIdx = new WeakMap<object, Map<number, string[]>>();

/** The post keys of a person in one day object, from an index person to posts kept per day object. */
const keysOn = (g: Record<string, number>, pid: number): string[] | undefined => {
  let m = dayIdx.get(g);
  if (!m) {
    m = new Map();
    for (const k in g) {
      const l = m.get(g[k]);
      if (l) l.push(k);
      else m.set(g[k], [k]);
    }
    dayIdx.set(g, m);
  }
  return m.get(pid);
};

/** The post of someone on a day (called for every candidate in every post). */
export const postOf = (s: AppState, date: ISODate, pid: number, exceptKey?: string): Post | undefined => {
  const g = dayGuards(s, date);
  if (!g) return undefined;
  const ks = keysOn(g, pid);
  if (!ks) return undefined;
  return allPosts(s.settings).find((x) => x.k !== exceptKey && ks.includes(x.k));
};

/** All the other posts of a person on the same day (for the two duties of a unit, twoPerDay.ts). */
export const personPostsOn = (s: AppState, date: ISODate, pid: number, exceptKey?: string): Post[] => {
  const g = dayGuards(s, date);
  const ks = g && keysOn(g, pid);
  if (!ks) return [];
  return ks
    .filter((k) => k !== exceptKey)
    .map((k) => postBy(s, k))
    .filter((x): x is Post => !!x);
};

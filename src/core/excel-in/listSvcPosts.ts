// The people of the app written into the blocks of a service list of ANOTHER unit (#419).
// Purpose: `assignPosts` puts the person of each post into the rows of its block (blocks that show the same service with 2+ people
//   per number continue each other: the 2nd block is the 2nd person of each number) and `appHours` / the hours step write the hours
//   of the app when the user asked the rows and hours to follow the app (`lst.fit`).
// Does NOT: read a file, detect blocks or write a cell by itself: the plan is a list of `Write` that `planSvc` returns.
// Owner layer: core/excel-in (pure: no fs, no Electron, no React).
// Why: ported from main (src/shared/unitLists.ts, #419); a new file because listSvc.ts keeps its size (rule 6). It does not import
//   listSvc.ts (no cycle): it needs only the shape of a block, a target and a match.
// Covering test: test/svc-fit.test.ts, test/unit-lists.test.ts.
import { key as cellKey, type SheetModel } from './sheetModel';
import type { Post } from '../model/duty';
import type { AppState } from '../model/state';
import type { Person } from '../model/person';
import { blocksOf } from '../model/settingsAccess';
import { hasShift } from '../model/shifts';
import { rankTxt } from '../people/ranks';
import { oursKey, txt, type ColPick, type Write } from './listCommon';

interface RowLike {
  r: number;
}
interface BlockLike {
  rows: RowLike[];
  groups: number[][];
}
interface TargetLike {
  value: string;
  groups: Post[][];
  kept?: boolean;
}
interface MatchLike {
  value: string;
  block: BlockLike;
}
/** The part of the plan of a service list that this file fills. */
interface PlanLike {
  writes: Write[];
  cleared: number;
  kept: number;
  placed: { post: string; pid: number; sheet: string; r: number; block?: string }[];
  unplaced: { post: string; label: string; who: string }[];
}
/** What `planSvc` has built so far and shares with this file. */
export interface PostsCtx {
  sh: SheetModel;
  s: AppState;
  plan: PlanLike;
  ours: Record<string, string>;
  fit: boolean;
  hoursCol: ColPick;
  rc: number | null;
  nc: number | null;
  done: Set<string>;
  assigned: Set<string>;
  g: Record<string, number>;
  pm: Map<number, Person>;
  sit(r: number, c: number): { r: number; c: number };
  put(r: number, c: number | null, value: string, role: 'rank' | 'name'): void;
  seatName(p: Person): string;
}

const digits = (x: string) => x.replace(/\D/g, '');

/**
 * The hours of each number of a duty when the user set them in the app (shifts, or hours like ΩΩ:ΛΛ in a duty without rotation); the
 * default hours (rotation of 2 hours, «ημέρα») do not count. `null` = the duty has no hours of its own: the file stays as it is.
 */
export function appHours(s: AppState, t: TargetLike): string[] | null {
  if (!t.value.startsWith('blk:') || t.kept) return null;
  const b = blocksOf(s.settings).find((x) => 'blk:' + x.id === t.value);
  if (!b) return null;
  const mine = hasShift(b.shift);
  const out = t.groups.map((gp) => {
    const h = (gp[0]?.hours || '').trim();
    return mine || (gp[0]?.rot == null && /\d{1,2}\s*[:.]\s*\d{2}/.test(h)) ? h : '';
  });
  return out.some(Boolean) ? out : null;
}

/** The name cell holds your own text or a formula: the rank is not written alone, the person stays without a post (and a warning says so). */
function place(c: PostsCtx, post: Post, p: Person, row: RowLike): void {
  const { sh, plan, ours, nc } = c;
  if (c.done.has(row.r + '')) return;
  c.done.add(row.r + '');
  c.assigned.add(post.k);
  const lost = () => plan.unplaced.push({ post: post.k, label: post.label, who: c.seatName(p) });
  if (nc == null) {
    lost();
    return;
  }
  const at = c.sit(row.r, nc);
  const cur = txt(sh.rows[at.r]?.[at.c]);
  if (sh.fx.has(cellKey(at.r, at.c)) || (cur && cur !== ours[oursKey(sh.name, at.r, at.c)])) {
    lost();
    return;
  }
  c.put(row.r, c.rc, rankTxt(p), 'rank');
  c.put(row.r, nc, c.seatName(p), 'name');
  plan.placed.push({ post: post.k, pid: p.id, sheet: sh.name, r: row.r });
}

/** Nobody assigned: only what the app wrote before is cleared. */
function clearRow(c: PostsCtx, row: RowLike): void {
  if (c.done.has(row.r + '')) return;
  c.done.add(row.r + '');
  for (const col of [c.rc, c.nc]) {
    if (col == null) continue;
    const at = c.sit(row.r, col);
    const cur = txt(c.sh.rows[at.r]?.[at.c]);
    if (cur && cur === c.ours[oursKey(c.sh.name, at.r, at.c)]) {
      c.plan.writes.push({ sheet: c.sh.name, r: at.r, c: at.c, value: null });
      c.plan.cleared++;
    } else if (cur) c.plan.kept++;
  }
}

/** The hours of the app go to the hours column of the first row of each number (the same digits as in the file = not touched). */
function writeHours<T extends TargetLike, B extends BlockLike>(c: PostsCtx, units: { t: T; blocks: B[] }[]): void {
  const hc = c.hoursCol.c;
  if (!c.fit || hc == null) return;
  for (const { t, blocks } of units) {
    const hs = appHours(c.s, t);
    if (!hs) continue;
    for (const b of blocks)
      for (const [gi, h] of hs.entries()) {
        const ug = b.groups[gi];
        const row = ug ? b.rows[ug[0]] : undefined;
        if (!row || !h) continue;
        const at = c.sit(row.r, hc);
        const cur = txt(c.sh.rows[at.r]?.[at.c]);
        if (c.sh.fx.has(cellKey(at.r, at.c)) || (cur && digits(cur) === digits(h))) continue;
        c.plan.writes.push({
          sheet: c.sh.name,
          r: at.r,
          c: at.c,
          value: h,
          exact: true,
          ...(cur && cur !== c.ours[oursKey(c.sh.name, at.r, at.c)] ? { over: cur } : {}),
        });
      }
  }
}

/**
 * The people of the posts into the rows of their blocks. Blocks of the file that show the same duty, when the duty has 2+ people per number
 * (ΠΕΡΙΠ… 1ο 2ο, 1ο 2ο), continue each other: the 2nd block is the 2nd person of each number. With 1 person per number every block fills alone.
 */
export function assignPosts<M extends MatchLike, T extends TargetLike>(c: PostsCtx, matches: M[], targets: T[]): void {
  const units: { t: T; blocks: M['block'][] }[] = [];
  for (const m of matches) {
    if (!m.value || m.value === 'ignore') continue;
    const t = targets.find((x) => x.value === m.value);
    if (!t) continue;
    const same =
      Math.max(1, ...t.groups.map((gp) => gp.length)) > 1 ? units.find((u) => u.t.value === m.value) : undefined;
    if (same) same.blocks.push(m.block);
    else units.push({ t, blocks: [m.block] });
  }
  for (const { t, blocks } of units) {
    const rowsOf = (gi: number): RowLike[] => blocks.flatMap((b) => (b.groups[gi] || []).map((i) => b.rows[i]));
    const left: { post: Post; p: Person }[] = [];
    for (const [gi, gp] of t.groups.entries()) {
      const rows = rowsOf(gi);
      for (const [pi, post] of gp.entries()) {
        const pid = c.g[post.k];
        const p = pid != null ? c.pm.get(pid) : undefined;
        const row = rows[pi];
        if (!row) {
          if (p) left.push({ post, p });
          continue;
        }
        if (p) place(c, post, p, row);
        else clearRow(c, row);
      }
      for (const row of rows.slice(gp.length)) clearRow(c, row); // rows of the number above the people of the app: they stay empty
    }
    // people without a row in their number take, in order, the rows of the numbers that the file has more than the app (1ο, 2ο instead of 1ο with 2 people)
    const spare = blocks.flatMap((b) => b.groups.slice(t.groups.length).flatMap((grp) => grp.map((i) => b.rows[i])));
    for (const { post, p } of left) {
      const row = spare.shift();
      if (row) place(c, post, p, row);
      else c.plan.unplaced.push({ post: post.k, label: post.label, who: c.seatName(p) });
    }
  }
  writeHours(c, units);
}

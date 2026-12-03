// The ΦΡΟΥΡΑ follows the services (main #432): the title of a renamed base service and the rows of empty numbers.
//
// Purpose: `frouraTitles` (a table filled by one base service that was renamed gets its name as the title),
//   `frouraTrim` (the rows of the empty numbers at the end of a table go away) and `followServices` (both, for
//   fillFroura: writes the titles, returns the rows to delete).
// Does NOT: delete rows (frouraHidden.ts `dropHiddenBlocks` does, with the rows of the switched-off services) or seat
//   the posts (frouraSeats.ts).
// Owner layer: main (architecture), `shared/forms`; uses the Excel engine `shared/excel/xlsx`; no Electron.
// Why: @decision Michael 1/12: «το έντυπο να ακολουθεί τις υπηρεσίες πιστά». With the services as they came, the file
//   stays the same: a default name keeps the template title, and a number row with anything else in it stays.
// Covering test: test/froura-follows.test.ts.
import type { Sheet, XlValue } from '../excel/xlsx';
import { tnorm, type FNum, type FTable, type FrouraMap } from '../../tplmap';
import type { Seat } from './frouraSeats';
import { refOf } from './common';
import { DEFAULT_BLOCKS, DEFAULT_BLOCKS_SPEN, type BlockDef, type Post } from '../../../shared/domain';

type Rect = { r1: number; r2: number; c1: number; c2: number };

/**
 * A renamed base service: the title of its table becomes its name. Only for a table filled by ONE base block; a default
 * name (or the same as the title) leaves the template as it is.
 * @param base - 'sven' or 'spen': the default blocks to compare the names with
 */
export function frouraTitles(
  map: FrouraMap,
  seats: Map<string, Seat>,
  posts: Post[],
  blocks: BlockDef[],
  base: string,
): Map<FTable, string> {
  const out = new Map<FTable, string>();
  const defs = base === 'spen' ? DEFAULT_BLOCKS_SPEN : DEFAULT_BLOCKS;
  for (const t of map.tables) {
    const ids = new Set(posts.filter((x) => seats.get(x.k)?.t === t).map((x) => x.block));
    if (ids.size !== 1) continue;
    const b = blocks.find((x) => x.id === [...ids][0]);
    const def = b && defs.find((x) => x.id === b.id);
    const name = b?.name.replace(/\s+/g, ' ').trim();
    if (!b || b.custom || !def || !name || name === def.name || tnorm(name) === tnorm(t.title)) continue;
    out.set(t, name);
  }
  return out;
}

/**
 * Empty numbers at the end of a table (fewer posts than the numbers of the template): their rows go, as long as they hold
 * nothing else (a table next to it that needs them, text, a merge that goes out of them); otherwise they stay as always.
 * @returns rows of the template (before rows were inserted)
 */
export function frouraTrim(map: FrouraMap, seats: Map<string, Seat>, vals: XlValue[][], merges: Rect[]): number[] {
  const used = new Set<FNum>();
  const seated = new Set<FTable>();
  for (const st of seats.values()) {
    if (st.n) used.add(st.n);
    if (st.t) seated.add(st.t);
  }
  const free = new Map<FNum, FTable>();
  for (const t of map.tables)
    if (seated.has(t)) for (let i = t.nums.length - 1; i >= 1 && !used.has(t.nums[i]); i--) free.set(t.nums[i], t);
  const all = map.tables.flatMap((t) => t.nums.map((n) => ({ n, t })));
  const cols = (t: FTable) => [Math.min(t.aa ?? t.name, t.name), Math.max(t.name, t.hours ?? t.name, t.note ?? t.name)];
  const rows = new Set<number>();
  for (const n of free.keys()) {
    const r1 = n.r;
    const r2 = n.r + n.h - 1;
    const touch = all.filter((x) => x.n.r <= r2 && x.n.r + x.n.h - 1 >= r1);
    if (!touch.every((x) => free.has(x.n))) continue;
    const cs = touch.map((x) => cols(x.t));
    const c1 = Math.min(...cs.map((c) => c[0]));
    const c2 = Math.max(...cs.map((c) => c[1]));
    let ok = !merges.some((m) => m.r2 >= r1 && m.r1 <= r2 && (m.r1 < r1 || m.r2 > r2));
    for (let r = r1; r <= r2 && ok; r++)
      for (let c = 1; c <= 40 && ok; c++)
        if ((c < c1 || c > c2) && String(vals[r - 1]?.[c - 1] ?? '').trim() !== '') ok = false;
    if (ok) for (let r = r1; r <= r2; r++) rows.add(r);
  }
  return [...rows];
}

/**
 * Writes the titles of the renamed base services and returns the rows (where they are now, after `down`) of the empty
 * numbers that go. Runs when everything is written, just before `dropHiddenBlocks`.
 * @param tplMerges - the merges of the sheet in template rows (taken before rows were inserted)
 */
export function followServices(
  ws: Sheet,
  map: FrouraMap,
  seats: Map<string, Seat>,
  posts: Post[],
  blocks: BlockDef[],
  base: string,
  vals: XlValue[][],
  tplMerges: Rect[],
  down: (r: number) => number,
): number[] {
  for (const [t, name] of frouraTitles(map, seats, posts, blocks, base)) ws.set(refOf(t.name, down(t.hr)), name);
  return frouraTrim(map, seats, vals, tplMerges).map(down);
}

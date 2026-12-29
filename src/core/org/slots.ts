// Stable slots of the offices below a unit (L5.6).
//
// Purpose: `withSlots` (gives every `below` office a slot number that never changes), `slotOf` (the slot of an office: its
//   place in `org.children` for a child, `org.slots[id]` for a `below` office), `readSlots` (`OrgFile.slots` from unknown JSON).
// Does NOT: read or write files (main saves the org file), or remap an id (merge.ts `remapPid`).
// Owner layer: core/org (no fs, no Electron, no React).
// Why: the duty state of a unit STORES remapped pids `(slot + 1) * 1_000_000 + pid` in `s.guards`. A child keeps its place in
//   `org.children`, but `below` is replaced by the tree of the child on every package and its order can change. So a `below`
//   office gets a slot once, from `BELOW_FIRST` up (the children use 0..99), and keeps it for good: the number of an office
//   that left is never given again, because old seats may still hold men with it.
// Decisions: `MAX_SLOT` keeps `(slot + 1) * 1_000_000 + pid` under 2^31 for any pid below 1_000_000, so no `| 0` or Int32
//   store can break it. An office that finds no free slot gets none and is left out of the pool.
// Covering test: test/levels-duties-tree.test.ts.
import type { OrgFile } from './types';

/** The first slot of an office that is not a direct child. Children use their place in `org.children` (0..99). */
export const BELOW_FIRST = 100;
/** The last slot: (2000 + 1) * 1_000_000 + 999_999 is under 2^31. */
export const MAX_SLOT = 2000;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** `OrgFile.slots` from unknown JSON: whole numbers from `BELOW_FIRST` to `MAX_SLOT`, each number once (the first id keeps it). Undefined when none is good. */
export function readSlots(v: unknown): Record<string, number> | undefined {
  if (!isObj(v)) return undefined;
  const used = new Set<number>();
  const out: Record<string, number> = {};
  for (const [id, n] of Object.entries(v)) {
    if (typeof n !== 'number' || !Number.isInteger(n) || n < BELOW_FIRST || n > MAX_SLOT || used.has(n)) continue;
    used.add(n);
    out[id] = n;
  }
  return Object.keys(out).length ? out : undefined;
}

/**
 * `org` with a slot for every `below` office that has none: the first free number from `BELOW_FIRST`, never one that is in
 * `slots` (also not the number of an office that is gone). `org` itself when nothing is missing (so a flat office is unchanged).
 */
export function withSlots(org: OrgFile): OrgFile {
  const missing = (org.below ?? []).filter((b) => org.slots?.[b.id] === undefined);
  if (missing.length === 0) return org;
  const slots = { ...org.slots };
  const used = new Set(Object.values(slots));
  let next = BELOW_FIRST;
  for (const b of missing) {
    while (used.has(next)) next++;
    if (next > MAX_SLOT) break;
    slots[b.id] = next;
    used.add(next);
  }
  return { ...org, slots };
}

/** The slot of office `id`: its place in `org.children`, else the number in `slots`; null for an unknown office or one with no slot yet. */
export function slotOf(org: Pick<OrgFile, 'children' | 'slots'>, id: string): number | null {
  const i = org.children.findIndex((c) => c.id === id);
  if (i >= 0) return i;
  return org.slots?.[id] ?? null;
}

/**
 * The slots of the offices of a joined state: the stable one (`slotOf`), and for an office that can have none (a full list)
 * a free number above `MAX_SLOT`, so two offices never share a number. Up to 2145 a number stays under 2^31.
 */
export function joinSlots(org: OrgFile, ids: string[]): number[] {
  const all = withSlots(org);
  let spare = MAX_SLOT;
  return ids.map((id) => slotOf(all, id) ?? ++spare);
}

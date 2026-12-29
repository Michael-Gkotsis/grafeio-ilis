// The tree of offices below one office, with the numbers of each line counted over its whole subtree (L5.4, pure).
//
// Purpose: `subtreeOf` (the `below` entries under an office, any depth), `treeLines` (one `TreeLine` per direct child:
//   its own numbers, its subtree sum, the offices with no copy, and the lines one step down).
// Does NOT: read a copy (main does), draw anything or change the org file.
// Owner layer: core/org (no fs, no Electron, no React).
// Why: «Όλη η …» must count the whole subtree and say which office a number comes from; one pure function keeps the
//   screen, the paper and the tests on the same rule.
// @decision Michael 17/12: each office counts only its own people; the line of a child = its own numbers + every office
//   below it (`sumRows`); an office with no copy adds nothing and is named.
// Decisions: an entry of `below` whose `up` leads nowhere (or loops) is never visited, so it is ignored and never throws.
// Covering test: test/levels-tree-sums.test.ts.
import { sumRows, type OfficeRow } from './sums';
import type { BelowOffice, ChildOffice, OrgFile } from './types';

/** One office of the tree with the numbers of its subtree. */
export interface TreeLine {
  office: ChildOffice | BelowOffice;
  /** Its own numbers; null = no copy. */
  own: OfficeRow | null;
  /** Own numbers + the numbers of every office below it; null when no office of the subtree has numbers. */
  row: OfficeRow | null;
  /** The names of the offices of this line (itself and the ones below) that have no copy. */
  missing: string[];
  /** The offices one step below it, same shape, recursive. */
  sub: TreeLine[];
}

type Tree = Pick<OrgFile, 'children'> & Partial<Pick<OrgFile, 'below'>>;

/** The offices of `below` that sit under the office `id`, at any depth, in the order of `below`. Never throws; a loop is cut. */
export function subtreeOf(org: Pick<OrgFile, 'below'>, id: string): BelowOffice[] {
  const below = org.below ?? [];
  const ids = new Set<string>([id]);
  // grow until no entry joins: `below` may list a child after its parent or before it
  for (let grown = true; grown; ) {
    grown = false;
    for (const b of below) {
      if (ids.has(b.id) || !ids.has(b.up)) continue;
      ids.add(b.id);
      grown = true;
    }
  }
  return below.filter((b) => b.id !== id && ids.has(b.id));
}

function lineOf(
  office: ChildOffice | BelowOffice,
  below: readonly BelowOffice[],
  rowOf: (id: string) => OfficeRow | null,
  seen: Set<string>,
): TreeLine {
  seen.add(office.id);
  const own = rowOf(office.id);
  const sub = below.filter((b) => b.up === office.id && !seen.has(b.id)).map((b) => lineOf(b, below, rowOf, seen));
  const rows = [own, ...sub.map((s) => s.row)].flatMap((r) => (r ? [r] : []));
  return {
    office,
    own,
    row: rows.length ? sumRows(rows) : null,
    missing: [...(own ? [] : [office.name]), ...sub.flatMap((s) => s.missing)],
    sub,
  };
}

/**
 * One `TreeLine` per direct child, in the order of `org.children`. With no `below` every line has `row === own` and no `sub`.
 * @param rowOf the numbers of an office by id (null = no copy)
 */
export function treeLines(org: Tree, rowOf: (id: string) => OfficeRow | null): TreeLine[] {
  const below = org.below ?? [];
  return org.children.map((c) => lineOf(c, below, rowOf, new Set<string>([c.id])));
}

/** A line of a tree with the numbers of `treeLines` (the IPC line and the paper line have this shape). */
interface RootLine<L> {
  office: { id: string };
  row: OfficeRow | null;
  own?: OfficeRow | null;
  sub?: L[];
}

const lineById = <L extends RootLine<L>>(lines: readonly L[], id: string): L | undefined => {
  for (const l of lines) {
    const hit = l.office.id === id ? l : lineById(l.sub ?? [], id);
    if (hit) return hit;
  }
  return undefined;
};

/**
 * L5.5 «<child> · όλο»: the line of `root` alone (its OWN numbers, no `sub`) and then the offices one step under it, each
 * with its subtree (L5.4). `root` may be any office of the tree. [] when it is not a line. The sum of the result = the
 * subtree row of `root`.
 */
export function rootLines<L extends RootLine<L>>(lines: readonly L[], root: string): L[] {
  const line = lineById(lines, root);
  if (!line) return [];
  const { own, sub, ...rest } = line;
  const alone = { ...rest, row: own !== undefined ? own : line.row } as L;
  return [alone, ...(sub ?? [])];
}

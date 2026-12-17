// The offices of a tree that one scope of the office switch shows (Office levels L5.5).
//
// Purpose: `subtreeRows` / `subtreeInOrder` (the offices under one direct child, in tree order), `mergeList` (the offices a
//   merged view joins), `mergeRefusal` + `MAX_MERGE` (too many copies), `scopeList` (the list for an analysis scope),
//   `officeInTree`, and the scope id `subOf(id)` = `sub:<id>` with `isSub` / `subRoot`.
// Does NOT: read or write files, load a copy or draw anything. `OrgFile.below` is only read.
// Owner layer: core/org (no fs, no Electron, no React). Why: main (merged state, analyses) and the renderer (switch,
//   banner, «Σήμερα») must agree on the same list and the same order.
// Rule: an entry of `below` whose `up` leads nowhere (or loops) is never visited. With no `below` every list is the plain
//   `org.children`, so a flat tree looks as before.
// Covering test: test/levels-switch-tree.test.ts.
import type { BelowOffice, ChildOffice, OrgFile } from './types';

/** A merged view joins at most this many copies, but only when the office has `below` (a flat «Όλη η Μονάδα» has no limit). */
export const MAX_MERGE = 9;

const SUB = 'sub:';

/** The scope id «<child> · όλο»: the child and every office under it. Not an office id (ids never hold a colon). */
export const subOf = (id: string): string => SUB + id;
/** True for the scope id made by `subOf`. */
export const isSub = (scope: string | null | undefined): boolean => !!scope && scope.startsWith(SUB);
/** The id of the direct child inside a `sub:` scope id. */
export const subRoot = (scope: string): string => scope.slice(SUB.length);

/**
 * The offices under the child `rootId`, depth first in the order of `org.below` (a parent before its offices), each with
 * its depth (1 = one step under the child). An office that does not lead up to `rootId` is left out.
 */
export function subtreeRows(org: OrgFile, rootId: string): { office: BelowOffice; depth: number }[] {
  const below = org.below ?? [];
  const out: { office: BelowOffice; depth: number }[] = [];
  const seen = new Set<string>([rootId]);
  // a stack of [parent id, depth]; reversed pushes keep the file order
  const todo: [string, number][] = [[rootId, 0]];
  while (todo.length) {
    const [parent, depth] = todo.pop() as [string, number];
    if (parent !== rootId) {
      const own = below.find((b) => b.id === parent);
      if (own) out.push({ office: own, depth });
    }
    const kids = below.filter((b) => b.up === parent && !seen.has(b.id));
    for (const b of kids) seen.add(b.id);
    for (let i = kids.length - 1; i >= 0; i -= 1) todo.push([kids[i].id, depth + 1]);
  }
  return out;
}

/** The offices under the child `rootId` in tree order (no depth). */
export const subtreeInOrder = (org: OrgFile, rootId: string): BelowOffice[] =>
  subtreeRows(org, rootId).map((r) => r.office);

/** «μόνος του» / «μόνη της» / «μόνο του» by the gender of the noun (a name is followed by it: «Η Μονάδα μόνη της»). */
export const ALONE = { m: ' μόνος του', f: ' μόνη της', n: ' μόνο του' } as const;

/** A direct child or an office of `below` by id. */
export const officeInTree = (org: OrgFile, id: string): ChildOffice | BelowOffice | undefined =>
  org.children.find((c) => c.id === id) ?? org.below?.find((b) => b.id === id);

/**
 * The offices a merged view joins, in tree order. No `root`: every child, each followed by the offices under it (with no
 * `below` this is exactly `org.children`). A `root`: that child and the offices under it; an unknown root gives [].
 */
export function mergeList(org: OrgFile, root?: string): ChildOffice[] {
  if (root !== undefined) {
    const child = org.children.find((c) => c.id === root);
    return child ? [child, ...subtreeInOrder(org, root)] : [];
  }
  if (!org.below?.length) return org.children;
  return org.children.flatMap((c) => [c, ...subtreeInOrder(org, c.id)]);
}

/** The offices of the list that have a copy. L6.3: an office with no app has numbers only, never a copy. */
export const withCopy = (list: ChildOffice[]): ChildOffice[] => list.filter((o) => o.last && !o.noApp);

/** The Greek reason a merged view of `list` is refused, or null. Only an office with `below` is ever refused. */
export function mergeRefusal(org: OrgFile, list: ChildOffice[]): string | null {
  if (!org.below?.length) return null;
  const n = withCopy(list).length;
  if (n <= MAX_MERGE) return null;
  return 'Είναι ' + n + ' γραφεία: πολλά για να τα δεις μαζί. Διάλεξε ένα γραφείο.';
}

/** True when the merged screens must ask for one office instead (`n` copies; flat trees never). */
export const tooManyToMerge = (org: OrgFile | null, n: number): boolean => !!org?.below?.length && n > MAX_MERGE;

/** The offices an analysis scope reads: `sub:<id>` = that subtree, anything else (`ALL`) = every office. */
export const scopeList = (org: OrgFile, scope: string): ChildOffice[] =>
  isSub(scope) ? mergeList(org, subRoot(scope)) : mergeList(org);

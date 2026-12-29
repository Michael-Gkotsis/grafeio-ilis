// The offices of a total as a tree, and the office of a person of a joined state.
//
// Purpose: `officeNodes` (the lines of a total: the own office, then each child with the offices under it), `nodeIds`
//   (every office of a line) and `officeFinder` (soldier number or cadre id of a joined state → office id).
// Does NOT: count anybody, read a copy or draw anything.
// Owner layer: core/org (no fs, no Electron, no React).
// Why: the office buttons and the tables with one row for each office must show the same offices in the same order.
// Covering test: test/office-nodes.test.ts.
import type { JoinedInfo } from '../model/joined';
import { belowIndex } from './pool';
import { officeInTree } from './scopeTree';
import type { ChildOffice, Office, OrgFile } from './types';

/** One office of a total. */
export interface OfficeNode {
  id: string;
  name: string;
  office: Office | ChildOffice;
  /** The office of this PC. */
  self?: true;
  /** `officeNodes(org, root)`: the root itself, without the offices under it. */
  only?: true;
  /** The offices one step under it. */
  below: OfficeNode[];
}

const nodeOf = (office: Office | ChildOffice, below: OfficeNode[]): OfficeNode => ({
  id: office.id,
  name: office.name,
  office,
  below,
});

/** The offices one step under `id`, each with its own; an office that was met before is left out (a loop in the file). */
const under = (org: OrgFile, id: string, seen: Set<string>): OfficeNode[] =>
  (org.below ?? []).flatMap((b) => {
    if (b.up !== id || seen.has(b.id)) return [];
    seen.add(b.id);
    return [nodeOf(b, under(org, b.id, seen))];
  });

/**
 * The lines of a total. No `root`: the own office when `own` (it has people), then every child. A `root`: that child
 * (or an office further down) alone (`only`), then the offices one step under it; an unknown root gives [].
 */
export function officeNodes(org: OrgFile, own: boolean, root?: string): OfficeNode[] {
  if (root === undefined) {
    const self: OfficeNode[] = own ? [{ ...nodeOf(org.self, []), self: true }] : [];
    return [...self, ...org.children.map((c) => nodeOf(c, under(org, c.id, new Set([c.id]))))];
  }
  const head = officeInTree(org, root);
  return head ? [{ ...nodeOf(head, []), only: true }, ...under(org, root, new Set([root]))] : [];
}

/** The id of a line and of every office under it. */
export const nodeIds = (n: OfficeNode): string[] => [n.id, ...n.below.flatMap(nodeIds)];

/** Finds the office of the people of a joined state; '' for a person of no office. */
export function officeFinder(joined: JoinedInfo): { ofPid: (pid: number) => string; ofCid: (cid: string) => string } {
  const own = joined.parts.find((p) => p.own)?.id ?? '';
  const bySlot = new Map(joined.parts.map((p) => [p.slot, p.id]));
  const ids = new Set(joined.parts.flatMap((p) => (p.own ? [] : [p.id])));
  return {
    ofPid: (pid) => bySlot.get(belowIndex(Math.abs(pid)) ?? -1) ?? '',
    ofCid: (cid) => {
      const id = cid.slice(0, Math.max(0, cid.indexOf(':')));
      return ids.has(id) ? id : own;
    },
  };
}

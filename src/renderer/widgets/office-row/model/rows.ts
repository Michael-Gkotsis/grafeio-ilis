// The lines of office buttons of a total: which buttons, which number, which one is pressed.
//
// Purpose: `officeRows` (the tree of the offices + the shown scope + the counts → the lines of buttons).
// Does NOT: count anybody (model/counts.ts), switch the office or draw (ui/OfficeRow.tsx).
// Owner layer: renderer/widgets/office-row. Why: pure, so the lines are tested without a render.
// Rule: line 1 = all, the own office (when it has people) and each child with an app; one more line for each office with
//   offices under it on the way to the shown one: all of it, it alone (when it has people of its own), the offices below.
// Covering test: test/office-row.test.ts.
import {
  ONLY_IT,
  allOf,
  nodeIds,
  officeNodes,
  ownRowLabel,
  subOf,
  type OfficeNode,
  type OrgFile,
} from '../../../../core/org';
import { allName } from '../../../features/org-send';
import { ALL } from '../../../shared/model';
import type { OfficeCounts } from './counts';

/** One button. `to` = the scope id of a press (null = the own office). */
export interface OfficeChip {
  key: string;
  label: string;
  /** Missing while the joined state is not read yet. */
  n?: number;
  pressed: boolean;
  to: string | null;
}

export interface RowInput {
  org: OrgFile;
  /** `shownScope` of the scope: null = the own office, `ALL`, `sub:<id>` or an office id. */
  shown: string | null;
  /** The ids of the offices that have anybody in the joined state; empty = not read yet. */
  present: Set<string>;
  counts?: OfficeCounts;
}

/** Without the offices with no app: they have no copy to open and nobody in the joined state. */
const withApp = (nodes: OfficeNode[]): OfficeNode[] =>
  nodes.filter((n) => !('noApp' in n.office && n.office.noApp)).map((n) => ({ ...n, below: withApp(n.below) }));

/** The offices from line 1 down to `id`; [] when `id` is none of them. */
function pathTo(nodes: OfficeNode[], id: string): OfficeNode[] {
  for (const n of nodes) {
    if (n.id === id) return [n];
    const under = pathTo(n.below, id);
    if (under.length) return [n, ...under];
  }
  return [];
}

export function officeRows({ org, shown, present, counts }: RowInput): OfficeChip[][] {
  const nodes = withApp(officeNodes(org, present.has(org.self.id)));
  const sum = (ids: string[]) => (counts ? ids.reduce((a, id) => a + (counts.get(id) ?? 0), 0) : undefined);
  const path = shown && shown !== ALL ? pathTo(nodes, shown.replace(/^sub:/, '')) : [];
  const chip = (n: OfficeNode, pressed: boolean): OfficeChip => ({
    key: n.id,
    label: n.self ? ownRowLabel(org) : n.name,
    n: sum(nodeIds(n)),
    pressed,
    to: n.self ? null : n.below.length ? subOf(n.id) : n.id,
  });
  const first: OfficeChip[] = [
    { key: ALL, label: allName(org.self), n: sum(nodes.flatMap(nodeIds)), pressed: shown === ALL, to: ALL },
    ...nodes.map((n) => chip(n, n.self ? shown === null : path[0]?.id === n.id)),
  ];
  const under = path.flatMap((node, depth) => {
    if (!node.below.length) return [];
    const whole: OfficeChip = {
      key: subOf(node.id),
      label: allOf(node.office),
      n: sum(nodeIds(node)),
      pressed: shown === subOf(node.id),
      to: subOf(node.id),
    };
    const alone: OfficeChip[] = present.has(node.id)
      ? [{ key: node.id, label: node.name + ONLY_IT, n: sum([node.id]), pressed: shown === node.id, to: node.id }]
      : [];
    return [[whole, ...alone, ...node.below.map((c) => chip(c, path[depth + 1]?.id === c.id))]];
  });
  return [first, ...under];
}

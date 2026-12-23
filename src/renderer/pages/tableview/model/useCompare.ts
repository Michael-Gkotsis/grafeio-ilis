// The changes of the comparison, as the panel and the line of chips make them.
//
// Purpose: `useCompare(m)` = what can be compared here, and `add`, `drop`, `move`, `diff`.
// Does NOT: decide the rules (model/compare.ts) or keep state (model/useSetup.ts).
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-compare-screen.test.ts.
import { useStore } from '../../../shared/model';
import { addThing, dropThing, moveThing, setDiff, type CmpContext, type CmpKind } from './compare';
import type { TableviewModel } from './useTableview';

/** The context of the comparison and its changes. */
export function useCompare(m: TableviewModel) {
  const { state, today } = useStore();
  const ctx: CmpContext = { state, today, offices: m.offices, everyOffice: m.everyOffice };
  const change = m.setup.compare;
  return {
    ctx,
    add: (kind: CmpKind, key: string) => change((d) => addThing(ctx, d, kind, key)),
    drop: (key: string) => change((d) => dropThing(d, key)),
    move: (key: string, by: -1 | 1) => change((d) => moveThing(d, key, by)),
    diff: (on: boolean) => change((d) => setDiff(d, on)),
  };
}

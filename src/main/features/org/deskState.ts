// What the desk screen shows about the other desks: names, areas, last times, rows waiting, full database needed (L3.3b).
//
// Purpose: `deskStateOf` (pure on the Store and the org file; no Electron; the row type is `DeskStateRow` of shared/ipc/org.ts).
// Does NOT: write anything, read a folder or judge a position (the rules are in core/org/deskSync.ts).
// Owner layer: main (architecture), `features/org`.
// Why: the screen of L3.3c needs one list. `waiting` = for the main desk, the rows of its journal a desk has not confirmed; for a
//   desk, its own rows the main desk has not confirmed (the journal of a desk holds only its own rows, so the width of the range
//   is the count, no scan). The times come from `OrgFile.deskSeen` (screen data, never a position).
// Covering test: test/levels-desk-sync.test.ts.
import { MAIN_DESK, desksOf, isMainDesk, selfDesk, type OrgFile } from '../../../core/org';
import type { DeskStateRow } from '../../../shared/ipc/org';
import { DESK_KEYS, getPos } from '../../shared/db/deskPos';
import { journalHead } from '../../shared/db/journal';
import type { Store } from '../../shared/db/store';

/** The rows of every desk; the main desk first. */
export function deskStateOf(store: Store, org: OrgFile): DeskStateRow[] {
  const self = selfDesk(org);
  const main = isMainDesk(org);
  const { head, acks, macked } = store.withDb(
    (db) => ({
      head: journalHead(db),
      acks: Object.fromEntries(desksOf(org).map((d) => [d.id, getPos(db, DESK_KEYS.ack(d.id))])),
      macked: getPos(db, DESK_KEYS.macked),
    }),
    false,
  );
  const width = (n: number | undefined): number => Math.max(0, head.next - 1 - Math.max(n ?? 0, head.first - 1));
  return desksOf(org).map((d) => {
    const seen = org.deskSeen?.[d.id];
    const ack = acks[d.id];
    const waiting =
      d.id === self
        ? 0
        : main
          ? width(ack && ack.base === head.base ? ack.n : undefined)
          : d.id === MAIN_DESK
            ? width(macked && macked.base === head.base ? macked.n : undefined)
            : 0;
    return {
      id: d.id,
      name: d.name,
      areas: [...(d.areas ?? [])],
      self: d.id === self,
      ...(seen?.in && { lastIn: seen.in }),
      ...(seen?.out && { lastOut: seen.out }),
      waiting,
      needFull: seen?.full === true,
      ...(seen?.old && { old: true as const }),
      ...(seen?.same && { same: seen.same }),
      ...(seen?.differ && { differ: seen.differ }),
      ...(seen?.stuck && { stuck: true as const }),
    };
  });
}

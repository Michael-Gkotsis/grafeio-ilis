// The move records of a move reason that is cut by «Σβήσε καταστάσεις και άδειες».
//
// Purpose: `movesAfterCut`: for each status APS with a kind (a reason that keeps him in the strength) that the cut
//   touches, the `out` move that made it (`Move.st`) and its return (`in`, `of`) follow what is left of the status.
//   Nothing left: the move is gone (as if it never happened, like `stayBack`). A part before the cut: the move returns
//   on the first cut day. A part after: it starts the day after the cut and keeps the old return (none = it stays open);
//   when a part before exists too, the part after is a new move with the same reason.
// Does NOT: change statuses (clearStatuses.ts does) or touch a move that has no status (a plain «Εκτός δύναμης…»).
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: a status cut alone would leave a move that says he is away on days he is not.
// Covering test: test/clear-statuses.test.ts.
import { addDays, type ISODate } from '../../lib/dates';
import type { Move, Person } from '../../model/person';
import type { Status } from '../../model/status';

/** The cut days. */
export interface Cut {
  from: ISODate;
  to: ISODate;
}

const ret = (id: string, of: string, on: ISODate): Move => ({
  id,
  dir: 'in',
  why: 'ΕΠΙΣΤΡΟΦΗ',
  on,
  of,
  done: true,
});

// The records that replace `m` and its return `bk` after the cut. `st` = the status before the cut, `left` = the
// statuses after it.
function replace(m: Move, bk: Move | undefined, st: Status, c: Cut, left: Status[], newId: () => string): Move[] {
  const before = st.from < c.from;
  const after = st.open || st.to > c.to;
  const next = addDays(c.to, 1);
  const out: Move[] = [];
  if (before) {
    out.push({ ...m, back: c.from }, ret(newId(), m.id, c.from));
  } else if (after) {
    out.push({ ...m, on: next }, ...(bk ? [bk] : []));
  }
  if (before && after) {
    // the part after the cut got a new status id (the part before kept the old one)
    const aft = left.find((x) => x.pid === st.pid && x.id !== st.id && x.kind === st.kind && x.from === next);
    if (aft) {
      const id = newId();
      const { back: _old, ...base } = m;
      out.push({ ...base, id, on: next, st: aft.id, ...(bk ? { back: bk.on } : {}) });
      if (bk) out.push(ret(newId(), id, bk.on));
    }
  }
  return out;
}

/**
 * The people with their moves changed for the cut `c`. `hit` = the move-reason statuses the cut touched (before the
 * cut), `left` = all statuses after it.
 */
export function movesAfterCut(people: Person[], hit: Status[], c: Cut, left: Status[], newId: () => string): Person[] {
  return people.map((p) => {
    let moves = p.moves || [];
    for (const st of hit.filter((x) => x.pid === p.id)) {
      const m = moves.find((x) => x.dir === 'out' && x.st === st.id);
      if (!m) continue;
      const bk = moves.find((x) => x.dir === 'in' && x.of === m.id);
      moves = [...moves.filter((x) => x !== m && x !== bk), ...replace(m, bk, st, c, left, newId)];
    }
    return moves === p.moves ? p : { ...p, moves };
  });
}

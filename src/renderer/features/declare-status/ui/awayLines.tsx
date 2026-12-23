// The line of the legal limit of an απόσπαση or διάθεση under the days of step 3.
// Purpose: `underDays` = `leaveLines` and then the line of an απόσπαση or διάθεση (ΦΕΚ proposal 12).
// Does NOT: count or word (entities/away-limit).
// Owner layer: renderer/features/declare-status. Covering test: test/away-limits-ui.test.ts.
import { awayKindOf } from '../../../../core/statuses/awayDays';
import { AwayLine } from '../../../entities/away-limit';
import type { Declare } from '../model/useDeclare';
import { leaveLines } from './leaveCheck';

/** Nothing for a status that is not an απόσπαση or a διάθεση, or with nobody chosen. */
function awayLines(d: Declare) {
  const { full } = d;
  const kind = awayKindOf(full);
  if (!kind || !d.cmd.pids.length) return null;
  return (
    <AwayLine
      state={d.base}
      pids={d.cmd.pids}
      kind={kind}
      from={full.from}
      to={full.to}
      open={!!full.open}
      more={d.cmd.more}
      onMore={(more) => d.setCmd((c) => ({ ...c, more }))}
    />
  );
}

/** Everything under the days of step 3: the leave lines, then the line of the απόσπαση. */
export const underDays = (d: Declare) => (
  <>
    {leaveLines(d)}
    {awayLines(d)}
  </>
);

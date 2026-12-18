// The lines under the days of a leave window: what is left, the warnings and the blocks (G1 part 3, mockup 5).
// Purpose: `LeaveLines` draws a `Gate`: for each man the small «μένουν N · με αυτή μένουν M» line, orange ⚠ lines, red ✕ lines
//   and the button «Επίτρεψέ του να περάσει το όριο…» under a blocked man.
// Does NOT: judge anything (model/gate.ts did), save the permission (`OverOkDialog` does) or stop a command.
// Owner layer: renderer/entities/leave-limit. Covering test: test/leave-check-ui.test.ts.
import { Button } from '../../../shared/ui';
import { BLOCK_TAIL, leftLine, lineTone, type Gate } from '../model/gate';

/** Props of {@link LeaveLines}. */
export interface LeaveLinesProps {
  gate: Gate;
  /** Opens the permission window for this man; missing = no button (a read-only place). */
  onPermit?: (pid: number) => void;
}

/** The mark of a tone: a word-free sign is not enough alone, the line says the reason too. */
const MARK = { warn: '⚠', bad: '✕' } as const;

/** Nothing when no man has a line to show. */
export function LeaveLines({ gate, onPermit }: LeaveLinesProps) {
  const named = gate.rows.length > 1;
  const shown = gate.rows.filter((r) => r.left || r.verdict.warn.length);
  if (!shown.length) return null;
  return (
    <ul className="lvl" aria-label="Έλεγχος ορίων άδειας">
      {shown.map((r) => (
        <li key={r.pid} className="lvl__man">
          {r.left && <span className="lvl__left">{leftLine(gate, r, named)}</span>}
          {r.verdict.warn.map((w) => (
            <span key={w} className={'lvl__line lvl__line--' + lineTone(w)}>
              {MARK[lineTone(w)]} {w}
            </span>
          ))}
          {r.verdict.block && onPermit && (
            <Button size="sm" variant="outline" onClick={() => onPermit(r.pid)}>
              Επίτρεψέ του να περάσει το όριο…
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}

export { BLOCK_TAIL };

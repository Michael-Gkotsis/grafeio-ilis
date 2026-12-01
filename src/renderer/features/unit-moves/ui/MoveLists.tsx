// The lists of the moves that wait (unit mode).
// Purpose: `ScheduledMoves` (Ρυθμίσεις › ΕΣΣΟ και κινήσεις, with «Ακύρωση») and `TodayMoves` (the «Σήμερα» card of
//   the next 7 days, only when there are any).
// Does NOT: add or apply a move.
// Owner layer: renderer/features/unit-moves. Why: both lists group the discharges of one ΕΣΣΟ in one row.
// Covering test: test/unit-moves.test.ts.
import { useMemo } from 'react';
import { addDays, dm, dmy } from '../../../../shared/dates';
import { moveRows, pendingMoves, type MoveRow } from '../../../../shared/mode';
import { rkShort } from '../../../entities/person';
import { useNav, useStore } from '../../../shared/model';
import { Button, Card, GoLink, useToast } from '../../../shared/ui';

/** «Ρυθμίσεις › ΕΣΣΟ και κινήσεις», where all the scheduled moves are. */
const essoLink = (
  <GoLink view="templates" params={{ tab: 'esso' }}>
    Ρυθμίσεις › ΕΣΣΟ και κινήσεις
  </GoLink>
);

/** The row text: a link to the card for one person, plain text for a group. */
function RowName({ r }: { r: MoveRow }) {
  const nav = useNav();
  const pid = r.pid;
  return pid ? (
    <button type="button" className="linkish" onClick={() => nav.openPerson(pid)}>
      {r.text}
    </button>
  ) : (
    r.text
  );
}

/** Every move after today, with «Ακύρωση» (a group cancels all its moves). */
export function ScheduledMoves() {
  const { state, run, today } = useStore();
  const toast = useToast();
  const rows = useMemo(
    () =>
      moveRows(
        pendingMoves(state.people).filter((x) => x.m.on > today),
        (p) => rkShort(p),
      ),
    [state.people, today],
  );
  const cancel = async (r: MoveRow) => {
    for (const x of r.ids) if (!(await run({ t: 'cancelMove', pid: x.pid, id: x.id }, false))) return;
    toast({ text: 'Ακυρώθηκε' });
  };
  return (
    <Card title="Κινήσεις των επόμενων ημερών">
      {rows.length ? (
        <ul className="hist">
          {rows.map((r) => (
            <li key={r.key}>
              <span className="num">{dmy(r.on)}</span> <RowName r={r} />{' '}
              <Button size="sm" variant="ghost" onClick={() => cancel(r)}>
                Ακύρωση
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="note" style={{ margin: 0 }}>
          Καμία προγραμματισμένη κίνηση. Τις βάζεις από την καρτέλα του στρατιώτη («Κίνηση…») ή με «Απόλυση ΕΣΣΟ…».
        </p>
      )}
    </Card>
  );
}

/** The moves of the next 7 days (at most 8 rows); nothing when there are none. */
export function TodayMoves() {
  const { state, today } = useStore();
  const rows = useMemo(
    () =>
      moveRows(
        pendingMoves(state.people, addDays(today, 7)).filter((x) => x.m.on > today),
        (p) => rkShort(p),
      ),
    [state.people, today],
  );
  if (!rows.length) return null;
  return (
    <Card flush={true} title="Κινήσεις δύναμης · 7 μέρες">
      <ul className="rows">
        {rows.slice(0, 8).map((r) => (
          <li key={r.key}>
            {r.pid ? <RowName r={r} /> : <span>{r.text}</span>}
            <span className="muted">{dm(r.on)}</span>
          </li>
        ))}
      </ul>
      {rows.length > 8 && (
        <p className="note rows__more">
          Και άλλες {rows.length - 8} στις {essoLink}.
        </p>
      )}
    </Card>
  );
}

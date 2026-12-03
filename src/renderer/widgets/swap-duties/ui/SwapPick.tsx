// The choice of the other cell in «Ανταλλαγή με άλλη μέρα…» of the Θέσεις (main #436, Michael 1/12, 7b).
// Purpose: `SwapPick`: the day and the soldier, and what he has that day (a duty, or an empty cell: same day only).
// Does NOT: check the swap (the dialog shows the plan of `swapPlan`).
// Owner layer: renderer/widgets/swap-duties. Why: ported from main #436 (DateField and PersonPicker as in the other dialogs).
// Covering test: test/swap-duties-7b.test.ts.
import { useMemo, useState } from 'react';
import { calSeats } from '../../../../core/cadre/monthCal';
import { activePeople, seatMap } from '../../../../core/duty/indexes';
import { postBy } from '../../../../core/duty/posts';
import type { SwapCell } from '../../../../core/duty/swapDuties';
import { dm, dow, type ISODate } from '../../../../core/lib/dates';
import { postTxt } from '../../../../core/model/blocks';
import { shortName } from '../../../../core/model/person';
import { PersonPicker } from '../../../entities/person';
import { useStore } from '../../../shared/model';
import { DateField } from '../../../shared/ui';
import { cellOf } from '../model/view';

/** Props of {@link SwapPick}: `a` = the duty of the Θέσεις, `b` = the cell picked so far. */
export interface SwapPickProps {
  a: SwapCell;
  b: SwapCell | null;
  onPick: (b: SwapCell | null) => void;
}

/** The day and the soldier. */
export function SwapPick({ a, b, onPick }: SwapPickProps) {
  const { state } = useStore();
  const [date, setDate] = useState<ISODate>(a.date);
  const [pid, setPid] = useState<number | null>(null);
  const people = useMemo(() => activePeople(state).filter((p) => p.id !== a.pid), [state, a.pid]);
  const choose = (d: ISODate, q: number | null) => {
    setDate(d);
    setPid(q);
    onPick(q && d ? cellOf(state, q, d) : null);
  };
  const p = b && seatMap(state).get(b.pid);
  const post = b?.k ? postBy(state, b.k) : undefined;
  // 2 duties on one day: the first one is picked
  const more = b?.k && calSeats(state, b.pid, b.date, b.date).length > 1 ? ' (και άλλη μία)' : '';
  const has = !b
    ? ''
    : b.k
      ? 'έχει υπηρεσία ' + (post ? postTxt(post) : b.k) + more
      : 'δεν έχει υπηρεσία' + (date !== a.date ? ' (κενό κελί: γίνεται ανταλλαγή μόνο την ίδια μέρα)' : '');
  return (
    <div className="swp__pick">
      <div className="field">
        <label className="field__label" htmlFor="sw-d">
          Με ποια μέρα
        </label>
        <DateField id="sw-d" value={date} onChange={(e) => choose(e.target.value, pid)} />
      </div>
      <div className="field">
        <label className="field__label" htmlFor="sw-p">
          Με ποιον στρατιώτη
        </label>
        <PersonPicker
          id="sw-p"
          autoFocus
          placeholder="Επώνυμο, όνομα ή ΑΣΜ…"
          date={date}
          people={people}
          value={pid}
          onChange={(id) => choose(date, id)}
        />
      </div>
      {b && p && (
        <p className="note swp__has">
          {shortName(p)} {dow(b.date)} {dm(b.date)}: {has}
        </p>
      )}
    </div>
  );
}

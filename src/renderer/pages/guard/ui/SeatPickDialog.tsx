// «Ποιος μπαίνει στη θέση;»: the picker of one seat of the «Θέσεις» tab (UX v2 step 2, Michael 4/12).
// Purpose: `SeatPickDialog` shows who can take the seat in the order of the fairness (the first has the turn), who
//   cannot and why, a search box, and the other things you do to a seat: «Ανταλλαγή με άλλη μέρα…», «Γιατί αυτή η
//   σειρά;» and «Άδειασε τη θέση».
// Does NOT: decide the rules (`guardUnavailable`, `orderFor` do) or place anybody by itself: «Βάλε αυτόν» calls
//   `G.assign`, a person who cannot calls `G.blocked` (the old question «παρά τον κανόνα», swap or move).
// Owner layer: renderer/pages/guard. Why: it replaces the search box that sat inside each seat row; the key Ν opens it.
// Covering test: test/ux-seat-pick.test.ts, test/guard-page-view.test.ts.
import { useMemo, useState } from 'react';
import { postTxt, type Person } from '../../../../shared/domain';
import { emptyStat, guardUnavailable, orderFor, pickPeople } from '../../../../shared/rules';
import { Button, Dialog } from '../../../shared/ui';
import { seatHint } from '../model/seatHint';
import { seatPickRows, STRICT_ROW_TXT, strictHit } from '../model/seatPick';
import type { Guard } from '../model/useGuard';
import { CanRow, NoRow, StrictAsk } from './SeatPickRows';

const FIRST = 4;

/** Props of {@link SeatPickDialog}. */
export interface SeatPickDialogProps {
  G: Guard;
  /** The key of the seat. */
  k: string;
}

/** The small line of a person who can take the seat. */
function noteOf(G: Guard, k: string, p: Person): string {
  const x = G.posts.find((q) => q.k === k)!;
  const hint = seatHint(G, x, p);
  const n = (G.st.get(p.id) || emptyStat()).total;
  return [n + (n === 1 ? ' υπηρεσία' : ' υπηρεσίες') + ' τον μήνα', hint].filter(Boolean).join(' · ');
}

/** The picker of the seat `k`. */
export function SeatPickDialog({ G, k }: SeatPickDialogProps) {
  const { state, date, g, assign, blocked, setPickK, sw, today, unlocked, setRules, posts } = G;
  const x = posts.find((q) => q.k === k);
  const holder = g[k] || null;
  const [q, setQ] = useState('');
  const [allCan, setAllCan] = useState(false);
  const [showNo, setShowNo] = useState(false);
  const [strict, setStrict] = useState<Person | null>(null);
  const order = useMemo(() => orderFor(state, date, k), [state, date, k]);
  const people = useMemo(() => pickPeople(state), [state]);
  const rows = useMemo(
    () => seatPickRows({ people, order, holder, unavailable: (p) => guardUnavailable(state, date, p.id, k), q }),
    [people, order, holder, state, date, k, q],
  );
  if (!x) return null;
  const close = () => setPickK(null);
  const place = (p: Person) => {
    close();
    assign(k, p.id, holder || undefined);
  };
  // P-069: an armed man on a strict unarmed seat is asked once, before he goes in
  const put = (p: Person) => (strictHit(state, date, p, x) ? setStrict(p) : place(p));
  const ask = (p: Person, why: string) => {
    close();
    blocked(k, p, why);
  };
  const openRules = () => {
    close();
    setRules(true);
  };
  const swapDay = () => {
    if (!holder) return;
    close();
    sw.open({ pid: holder, date, k }, undefined, date < today && !!unlocked[date]);
  };
  const empty = () => {
    close();
    assign(k, null);
  };
  const typed = q.trim().length > 0;
  const shownCan = allCan || typed ? rows.can : rows.can.slice(0, FIRST);
  return (
    <Dialog
      size="lg"
      title="Ποιος μπαίνει στη θέση;"
      description={postTxt(x) + ' · ' + (x.armed ? 'ένοπλη' : 'άοπλη') + ' υπηρεσία'}
      onClose={close}
      footer={
        <>
          <button type="button" className="linkish seat-pick__link" onClick={openRules}>
            Γιατί αυτή η σειρά;
          </button>
          {holder && (
            <Button variant="outline" onClick={swapDay}>
              Ανταλλαγή με άλλη μέρα…
            </Button>
          )}
          {holder && (
            <Button variant="destructive" onClick={empty}>
              Άδειασε τη θέση
            </Button>
          )}
          <Button variant="outline" onClick={close}>
            Άκυρο
          </Button>
        </>
      }
    >
      <input
        className="ui-input seat-pick__search"
        data-autofocus=""
        placeholder="Γράψε επώνυμο για να βρεις κάποιον…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <section className="seat-pick__group">
        <h3 className="seat-pick__hd">
          Μπορούν{' '}
          <span>· {rows.can.length + (rows.can.length > 0 && !typed ? ' · πρώτος όποιος έχει σειρά' : '')}</span>
        </h3>
        {rows.can.length === 0 ? (
          <p className="seat-pick__none">Κανείς δεν μπορεί να μπει με τους κανόνες. Δες τους «Δεν μπορούν».</p>
        ) : (
          <ol className="seat-pick__list">
            {shownCan.map((p, i) => (
              <CanRow key={p.id} n={i + 1} p={p} note={noteOf(G, k, p)}
                warn={strictHit(state, date, p, x) ? STRICT_ROW_TXT : undefined}
                turn={i === 0 && !typed}
                onPut={put}
              />
            ))}
          </ol>
        )}
        {!typed && rows.can.length > FIRST && (
          <div className="seat-pick__more">
            <span>{allCan ? 'Όλοι όσοι μπορούν' : 'και ' + (rows.can.length - FIRST) + ' ακόμα'}</span>
            <Button variant="outline" size="sm" onClick={() => setAllCan(!allCan)}>
              {allCan ? 'Δείξε λιγότερους ▴' : 'Δείξε όλους ▾'}
            </Button>
          </div>
        )}
      </section>
      <section className="seat-pick__group">
        <h3 className="seat-pick__hd">
          Δεν μπορούν <span>· {rows.cannot.length}</span>
          {rows.cannot.length > 0 && !typed && (
            <Button variant="outline" size="sm" onClick={() => setShowNo(!showNo)}>
              {showNo ? 'Κρύψε ▴' : 'Δείξε ▾'}
            </Button>
          )}
        </h3>
        {(showNo || typed) && (
          <ol className="seat-pick__list">
            {rows.cannot.map((r) => (
              <NoRow
                key={r.p.id}
                p={r.p}
                why={r.why}
                label={r.why.startsWith('Ήδη ') ? (holder ? 'Ανταλλαγή…' : 'Μετακίνηση…') : 'Βάλε παρ’ όλα αυτά…'}
                state={state}
                onPut={ask}
              />
            ))}
          </ol>
        )}
      </section>
      {strict && (
        <StrictAsk
          onNo={() => setStrict(null)}
          onYes={() => {
            const p = strict;
            setStrict(null);
            place(p);
          }}
        />
      )}
    </Dialog>
  );
}

// «Ποιος μπαίνει στη θέση;»: the picker of one seat of the «Θέσεις» tab (UX v2 step 2, Michael 4/12; PR 2.19).
// Purpose: `SeatPickDialog` shows who can take the seat in the order of the fairness (the first has the turn, each name
//   says why: «Γιατί πρώτος»), who has an exit («Έχουν έξοδο»: choosing him takes the exit away, one undo), who cannot and
//   why, a search box, a room filter, and the other things you do to a seat: «Ανταλλαγή με άλλη μέρα…», «Γιατί αυτή η
//   σειρά;» and «Άδειασε τη θέση».
// Does NOT: decide the rules (`guardUnavailable`, `orderFor` do) or place anybody by itself: «Βάλε αυτόν» calls
//   `G.assign`, a person who cannot calls `G.blocked` (the old question «παρά τον κανόνα», swap or move).
// Owner layer: renderer/pages/guard. Why: it replaces the search box that sat inside each seat row; the key Ν opens it.
//   The three boxes have a fixed height, so the window is full height at once and does not grow (Michael, M-06).
// Covering test: test/ux-seat-pick.test.ts, test/pr219-seat-pick.test.ts, test/guard-page-view.test.ts.
import { useState } from 'react';
import { postTxt, type Person } from '../../../../shared/domain';
import { pickerLines } from '../../../../core/duty/wishes';
import { noWeaponWarn } from '../../../../core/duty/weaponWarn';
import { twoMode } from '../../../../core/duty/twoPerDay';
import { cx } from '../../../shared/lib/cx';
import { dutyShows } from '../../../shared/lib/dutyShows';
import { Dialog } from '../../../shared/ui';
import { seatHint } from '../model/seatHint';
import { rowWarn, strictHit } from '../model/seatPick';
import { useSeatPick } from '../model/useSeatPick';
import type { Guard } from '../model/useGuard';
import { PickBox, SeatPickBar, SeatPickFoot } from './SeatPickBox';
import { CanRow, NoRow, StrictAsk } from './SeatPickRows';

const FIRST = 4;
const EXIT_NOTE = 'Διαλέγοντάς τον, φεύγει η έξοδός του εκείνη τη μέρα.';

/** Props of {@link SeatPickDialog}. */
export interface SeatPickDialogProps {
  G: Guard;
  /** The key of the seat. */
  k: string;
}

/** What the closed functions take out of the picker. An exit still keeps a man out, so its box stays while filled. */
function pickShows(state: Guard['state'], date: string, x: Guard['posts'][number], exits: number) {
  const { outs, weapons } = dutyShows(state.settings);
  // his wish of the day and a pair this seat would break (improvements 13, 14)
  const wishOf = (p: Person) => pickerLines(state, date, p.id, x);
  return {
    exitBox: outs || exits > 0,
    wishOf,
    markOf: (p: Person) => [
      ...(weapons && noWeaponWarn(state, p.id, x) ? ['χωρίς αρ. όπλου'] : []),
      ...wishOf(p),
    ],
  };
}

type StrictPick = { p: Person; drop: boolean };

/** P-069: the one question before an armed man takes a strict unarmed seat. */
function strictAsk(s: StrictPick, set: (v: null) => void, place: (p: Person, drop: boolean) => void) {
  return (
    <StrictAsk
      onNo={() => set(null)}
      onYes={() => {
        set(null);
        place(s.p, s.drop);
      }}
    />
  );
}

/** The picker of the seat `k`. */
export function SeatPickDialog({ G, k }: SeatPickDialogProps) {
  const { state, date, assign, blocked, setPickK, sw, today, unlocked, setRules, posts } = G;
  const x = posts.find((q) => q.k === k);
  const P = useSeatPick(G, k);
  const { holder, rows, q } = P;
  const [more, setMore] = useState({ can: false, exit: false, no: false });
  const [strict, setStrict] = useState<{ p: Person; drop: boolean } | null>(null);
  if (!x) return null;
  const close = () => setPickK(null);
  const place = (p: Person, drop: boolean) => {
    close();
    assign(k, p.id, holder || undefined, undefined, undefined, undefined, drop);
  };
  // P-069: an armed man on a strict unarmed seat is asked once, before he goes in
  const put = (p: Person, drop = false) => (strictHit(state, date, p, x) ? setStrict({ p, drop }) : place(p, drop));
  const ask = (p: Person, why: string) => {
    close();
    blocked(k, p, why);
  };
  // Q7 (P-205): a training centre never gives two duties on one day by itself; by hand it can, with a reason
  const both = twoMode(state) === 'never';
  const askBoth = (p: Person, why: string) => {
    close();
    blocked(k, p, why, true);
  };
  const openRules = () => {
    close();
    setRules(true);
  };
  const swapDay = () => {
    close();
    sw.open({ pid: holder!, date, k }, undefined, date < today && !!unlocked[date]);
  };
  const empty = () => {
    close();
    assign(k, null);
  };
  const typed = q.trim().length > 0;
  const lim = (n: number, on: boolean) => (typed || on ? n : FIRST);
  const flip = (a: 'can' | 'exit' | 'no') => () => setMore({ ...more, [a]: !more[a] });
  const toggleOf = (a: 'can' | 'exit', n: number) =>
    !typed && n > FIRST ? { label: more[a] ? 'Κρύψε ▴' : 'Δείξε όλους ▾', onClick: flip(a) } : undefined;
  const noteOf = (p: Person) => [P.metaOf(p), seatHint(G, x, p)].filter(Boolean).join(' · ');
  const { exitBox, markOf, wishOf } = pickShows(state, date, x, rows.exit.length);
  return (
    <Dialog
      size="xl"
      title="Ποιος μπαίνει στη θέση;"
      description={postTxt(x) + ' · ' + (x.armed ? 'ένοπλη' : 'άοπλη') + ' υπηρεσία'}
      onClose={close}
      footer={
        <SeatPickFoot
          onRules={openRules}
          onSwapDay={holder ? swapDay : undefined}
          onEmpty={holder ? empty : undefined}
          onClose={close}
        />
      }
    >
      <div className="seat-pick">
        <SeatPickBar sources={P.sources} q={q} onQ={P.setQ} rooms={P.rooms} room={P.room} onRoom={P.setRoom} />
        <div className={cx('seat-pick__grid', !exitBox && 'seat-pick__grid--noexit')}>
          <PickBox area="can" title="Μπορούν" count={'· ' + rows.can.length} toggle={toggleOf('can', rows.can.length)}>
            {rows.can.length === 0 ? (
              <p className="seat-pick__none">
                {rows.exit.length ? 'Κανείς δεν είναι ελεύθερος. Δες τους «Έχουν έξοδο».' : 'Κανείς δεν μπορεί να μπει με τους κανόνες. Δες τους «Δεν μπορούν».'}
              </p>
            ) : (
              <ol className="seat-pick__list">
                {rows.can.slice(0, lim(rows.can.length, more.can)).map((p, i) => (
                  <CanRow
                    key={p.id}
                    n={i + 1}
                    p={p}
                    note={noteOf(p)}
                    order={P.orderLine.get(p.id)}
                    marks={markOf(p)}
                    rooms={state.settings.rooms} office={P.officeOf(p)}
                    warn={rowWarn(state, date, p, x)}
                    turn={i === 0 && !typed}
                    onPut={(m) => put(m)}
                  />
                ))}
              </ol>
            )}
          </PickBox>
          {exitBox && (
            <PickBox area="exit" title="Έχουν έξοδο" count={'· ' + rows.exit.length} toggle={toggleOf('exit', rows.exit.length)} note={rows.exit.length ? EXIT_NOTE : undefined}>
              {rows.exit.length === 0 ? (
                <p className="seat-pick__none">Κανείς με έξοδο αυτή τη μέρα.</p>
              ) : (
                <ol className="seat-pick__list">
                  {rows.exit.slice(0, lim(rows.exit.length, more.exit)).map((p, i) => (
                    <CanRow
                      key={p.id}
                      n={i + 1}
                      p={p}
                      note={noteOf(p)}
                      order={P.orderLine.get(p.id)}
                      marks={markOf(p)}
                      rooms={state.settings.rooms} office={P.officeOf(p)}
                      warn={rowWarn(state, date, p, x)}
                      turn={false}
                      onPut={(m) => put(m, true)}
                    />
                  ))}
                </ol>
              )}
            </PickBox>
          )}
          <PickBox
            area="no"
            title="Δεν μπορούν"
            count={'· ' + rows.cannot.length}
            toggle={rows.cannot.length > 0 && !typed ? { label: more.no ? 'Κρύψε ▴' : 'Δείξε ▾', onClick: flip('no') } : undefined}
          >
            {(more.no || typed) && rows.cannot.length > 0 ? (
              <ol className="seat-pick__list">
                {rows.cannot.map((r) => (
                  <NoRow
                    key={r.p.id}
                    p={r.p}
                    why={r.why}
                    meta={P.metaOf(r.p)}
                    marks={wishOf(r.p)}
                    office={P.officeOf(r.p)}
                    label={r.why.startsWith('Ήδη ') ? (holder ? 'Ανταλλαγή…' : 'Μετακίνηση…') : 'Βάλε παρ’ όλα αυτά…'}
                    both={both && r.why.startsWith('Ήδη ') ? { label: 'Βάλ’ τον και στις δύο…', onPut: askBoth } : undefined}
                    state={state}
                    onPut={ask}
                  />
                ))}
              </ol>
            ) : (
              <p className="seat-pick__none">{rows.cannot.length ? 'Πάτα «Δείξε» για να δεις γιατί δεν μπορούν.' : 'Κανείς.'}</p>
            )}
          </PickBox>
        </div>
      </div>
      {strict && strictAsk(strict, setStrict, place)}
    </Dialog>
  );
}

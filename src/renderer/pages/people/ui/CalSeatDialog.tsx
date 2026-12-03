// «Υπηρεσία…» on one day of the «Ημερολόγιο μήνα» (main #438, Michael 1/12): the seats of the day with the check for
// the soldier, as the Θέσεις show them; also «Άλλη θέση…» (he leaves the seat he has).
// Purpose: `CalSeatDialog`: «Μόνο κενές», «Μετακίνησέ τον από…», «Μήνας: … → …», the seats per service, the reason when a
//   rule breaks, the unlock of a past day; the button calls `onGo`.
// Does NOT: write (model/useCalDuty.tsx) or check a seat (core/cadre/calDuty.ts `seatGroups`).
// Owner layer: renderer/pages/people. Why: ported from main #438 in the rewrite design (shared Dialog, Alert, Button).
// Covering test: test/monthcal-assign.test.ts.
import { useMemo, useState } from 'react';
import { seatEffect, seatGroups, seatHours, type SeatChoice, type SeatGroup } from '../../../../core/cadre/calDuty';
import { calSeats } from '../../../../core/cadre/monthCal';
import { postBy } from '../../../../core/duty/posts';
import { stayPos } from '../../../../core/duty/stay';
import type { ISODate } from '../../../../core/lib/dates';
import { postTxt } from '../../../../core/model/blocks';
import { rkShort } from '../../../entities/person';
import { cx } from '../../../shared/lib/cx';
import { useStore } from '../../../shared/model';
import { Alert, Button, Dialog, Why } from '../../../shared/ui';
import { dayTxt, nameOf, seatNeed } from '../model/calDutyView';
import type { CalArgs } from '../model/useCalDutyRun';

/** Props of {@link CalSeatDialog}. `ask.move` = the seat he leaves («Άλλη θέση…»). */
export interface CalSeatDialogProps {
  ask: { pid: number; date: ISODate; move?: string };
  onClose: () => void;
  onGo: (a: CalArgs) => void;
}

// The state column of a seat: ✓ (with a note), «Είναι ήδη εδώ», or ⚠ and the reason.
function SeatState({ x }: { x: SeatChoice }) {
  if (x.state === 'here') return <span className="cd__st">Είναι ήδη εδώ</span>;
  if (x.state === 'warn') return <span className="cd__st is-wr">⚠ {x.why}</span>;
  return <span className="cd__st">✓ μπορεί{x.note && <small>⚠ {x.note}</small>}</span>;
}

interface SeatListProps {
  groups: SeatGroup[];
  date: ISODate;
  pick: string | null;
  onPick: (k: string) => void;
}

// The seats of the day per service; a click picks one.
function SeatList({ groups, date, pick, onPick }: SeatListProps) {
  const { state } = useStore();
  return (
    <div className="cd__list" role="listbox" aria-label="Θέσεις της μέρας">
      {groups.length === 0 ? (
        <p className="note">Δεν υπάρχει κενή θέση αυτή τη μέρα. Ξετσέκαρε «Μόνο κενές» για να δεις και τις γεμάτες.</p>
      ) : (
        groups.map((g) => {
          const ps = g.block.stay ? stayPos(g.block.stay, date) : null;
          const stay = g.block.stay
            ? ' · ίδια άτομα ' +
              g.block.stay.days +
              ' μέρες' +
              (ps ? ' · μέρα ' + ps.n + ' από ' + g.block.stay.days : '')
            : '';
          return (
            <div key={g.block.id} className="cd__grp">
              <h3 className="cd__hd">
                {g.block.name}
                <small>
                  {' · ' +
                    (g.block.armed
                      ? 'ένοπλη'
                      : g.block.only === 'unarmed' && g.block.who !== 'cadre'
                        ? 'αυστηρά άοπλη'
                        : 'άοπλη')}
                  {stay}
                </small>
              </h3>
              {g.seats.map((x) => (
                <button
                  key={x.post.k}
                  type="button"
                  role="option"
                  aria-selected={pick === x.post.k}
                  disabled={x.state === 'here'}
                  className={cx('cd__seat', pick === x.post.k && 'is-sel', x.state === 'warn' && 'is-wr')}
                  onClick={() => onPick(x.post.k)}
                >
                  <b className="cd__code">{x.post.short}</b>
                  <span className="cd__what">
                    {x.post.label}
                    <small>{seatHours(x.post)}</small>
                  </span>
                  <span className="cd__who">
                    {x.holder ? (
                      <span className="cd__held">{nameOf(state, x.holder)}</span>
                    ) : (
                      <span className="kenh-tag">Κενή</span>
                    )}
                  </span>
                  <SeatState x={x} />
                </button>
              ))}
            </div>
          );
        })
      )}
    </div>
  );
}

/** The dialog. */
export function CalSeatDialog({ ask, onClose, onGo }: CalSeatDialogProps) {
  const { state, today } = useStore();
  const { pid, date } = ask;
  const [onlyEmpty, setOnlyEmpty] = useState(true);
  const [pick, setPick] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [unlock, setUnlock] = useState(false);
  const other = calSeats(state, pid, date, date)[0]?.k; // the seat he has that day already
  const [mv, setMv] = useState(!!ask.move);
  const moveK = ask.move || (mv ? other : undefined);
  const groups = useMemo(() => seatGroups(state, date, pid, moveK), [state, date, pid, moveK]);
  const p = state.people.find((x) => x.id === pid)!;
  const sel = groups.flatMap((g) => g.seats).find((x) => x.post.k === pick);
  const selK = sel && sel.state !== 'here' ? sel.post.k : undefined;
  const eff = useMemo(() => (selK ? seatEffect(state, pid, date, selK, moveK) : null), [state, pid, date, selK, moveK]);
  const past = date < today;
  const need = seatNeed(sel, reason, past, unlock);
  const go = () => {
    if (!sel) return;
    const why = sel.state === 'warn' && reason.trim() ? { reason: reason.trim() } : {};
    onGo({ date, k: sel.post.k, pid, ...why, ...(moveK ? { move: moveK } : {}) });
  };
  const shown = groups
    .map((g) => ({ ...g, seats: g.seats.filter((x) => !onlyEmpty || !x.holder) }))
    .filter((g) => g.seats.length);
  const footer = (
    <>
      <Why text={need} />
      <Button variant="outline" onClick={onClose}>
        Άκυρο
      </Button>
      <Button disabled={!!need} why={need} data-autofocus="" onClick={go}>
        {sel ? "Βάλ' τον στο " + sel.post.short : "Βάλ' τον"}
      </Button>
    </>
  );
  const title = (ask.move ? 'Άλλη θέση: ' : 'Υπηρεσία: ') + rkShort(p) + ' · ' + dayTxt(date);
  return (
    <Dialog size="lg" title={title} onClose={onClose} footer={footer}>
      <div className="cd__bar">
        <label className="check">
          <input
            type="checkbox"
            className="ui-check"
            checked={onlyEmpty}
            onChange={(e) => setOnlyEmpty(e.target.checked)}
          />
          <span>Μόνο κενές</span>
        </label>
        {!ask.move && other && (
          <label className="check">
            <input
              type="checkbox"
              className="ui-check"
              checked={mv}
              onChange={(e) => {
                setMv(e.target.checked);
                setPick(null);
              }}
            />
            <span>Μετακίνησέ τον από {postTxt(postBy(state, other)!)}</span>
          </label>
        )}
        {eff && (
          <span className="cd__mon">
            Μήνας: {eff.kind} {eff.kb} → {eff.ka} · Σύν. {eff.tb} → {eff.ta}
          </span>
        )}
      </div>
      <SeatList groups={shown} date={date} pick={pick} onPick={setPick} />
      {sel && sel.state === 'warn' && (
        <div className="field cd__why">
          <label className="field__label" htmlFor="cd-why">
            Αιτία (απαραίτητη, γράφεται στο Ιστορικό) *
          </label>
          <input
            id="cd-why"
            className="ui-input"
            placeholder="π.χ. αλλαγή με συνάδελφο, εντολή λοχία"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>
      )}
      {sel?.holder && sel.state !== 'here' && (
        <p className="note">
          Ο {nameOf(state, sel.holder)} βγαίνει από τη θέση {sel.post.short}.
        </p>
      )}
      {past && (
        <Alert tone="info">
          <label className="check">
            <input
              type="checkbox"
              className="ui-check"
              checked={unlock}
              onChange={(e) => setUnlock(e.target.checked)}
            />
            <span>Περασμένη μέρα: ξεκλείδωσέ την για διόρθωση (όπως στις Θέσεις)</span>
          </label>
        </Alert>
      )}
    </Dialog>
  );
}

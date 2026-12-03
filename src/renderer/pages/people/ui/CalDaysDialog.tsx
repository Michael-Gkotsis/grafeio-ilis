// «Υπηρεσία…» on many days of the «Ημερολόγιο μήνα» (main #438, Michael 1/12): the same seat each day, checked day by day.
// Purpose: `CalDaysDialog`: the seat, «Μόνο μέρες που μπορεί», a table of the days (tick, day, who has the seat now, the
//   check for him), the reason, the unlock of past days; the button calls `onGo` (one command `assignDays`, one undo).
// Does NOT: write (model/useCalDuty.tsx) or check (core/cadre/calDuty.ts `daysPlan`, `daysDefault`).
// Owner layer: renderer/pages/people. Why: ported from main #438 in the rewrite design.
// Covering test: test/monthcal-assign.test.ts.
import { useMemo, useState } from 'react';
import { daysDefault, daysPlan, type DayRow } from '../../../../core/cadre/calDuty';
import { postBy, postsOn } from '../../../../core/duty/posts';
import { isHol } from '../../../../core/duty/holidays';
import { dm, type ISODate } from '../../../../core/lib/dates';
import type { Post } from '../../../../core/model/duty';
import { shortName } from '../../../../core/model/person';
import { rkShort } from '../../../entities/person';
import { cx } from '../../../shared/lib/cx';
import { useStore } from '../../../shared/model';
import { Alert, Button, Dialog, Select, Why } from '../../../shared/ui';
import { dayTxt, daysNeed, nameOf } from '../model/calDutyView';

/** Props of {@link CalDaysDialog}. `onGo(pid, k, dates, reason)`. */
export interface CalDaysDialogProps {
  ask: { pid: number; dates: ISODate[] };
  onClose: () => void;
  onGo: (pid: number, k: string, dates: ISODate[], reason: string) => void;
}

// The check of a day for him: ✓ (with a note), ⚠ and the reason, or ✗.
function DayState({ r }: { r: DayRow }) {
  const cls = cx(r.state === 'warn' && 'is-wr', r.state === 'no' && 'is-no');
  if (r.state === 'ok') return <td className={cls}>✓ μπορεί{r.note && <small>⚠ {r.note}</small>}</td>;
  return <td className={cls}>{(r.state === 'warn' ? '⚠ ' : '✗ ') + r.why}</td>;
}

/** The dialog. */
export function CalDaysDialog({ ask, onClose, onGo }: CalDaysDialogProps) {
  const { state, today } = useStore();
  const { pid, dates } = ask;
  const p = state.people.find((x) => x.id === pid)!;
  const seats = useMemo(() => {
    const m = new Map<string, Post>();
    for (const d of dates) for (const x of postsOn(state.settings, d)) if (!m.has(x.k)) m.set(x.k, x);
    return [...m.values()];
  }, [state.settings, dates]);
  const [k, setK] = useState<string>(seats[0]?.k || '');
  const [warnToo, setWarnToo] = useState(false);
  // what the user changed by hand: true = ticked, false = not
  const [hand, setHand] = useState<Record<string, boolean | undefined>>({});
  const [reason, setReason] = useState('');
  const [unlock, setUnlock] = useState(false);
  const base = useMemo(() => daysDefault(state, pid, k, dates, warnToo), [state, pid, k, dates, warnToo]);
  const on = useMemo(() => {
    const s = new Set(base);
    for (const d of dates) {
      if (hand[d] === true) s.add(d);
      else if (hand[d] === false) s.delete(d);
    }
    return s;
  }, [base, hand, dates]);
  const plan = useMemo(() => daysPlan(state, pid, k, dates, on), [state, pid, k, dates, on]);
  const post = postBy(state, k);
  const rows = plan.filter((r) => on.has(r.date));
  const warnDays = rows.filter((r) => r.state === 'warn');
  const pastDays = rows.filter((r) => r.date < today);
  const need = daysNeed(rows, reason, today, unlock);
  const cnt = rows.length + (rows.length === 1 ? ' μέρα' : ' μέρες');
  const footer = (
    <>
      <Why text={need} />
      <Button variant="outline" onClick={onClose}>
        Άκυρο
      </Button>
      <Button disabled={!!need} why={need} data-autofocus="" onClick={() => onGo(pid, k, [...on], reason.trim())}>
        {"Βάλ' τον σε " + cnt}
      </Button>
    </>
  );
  const n = dates.length + (dates.length === 1 ? ' μέρα' : ' μέρες');
  const title = 'Υπηρεσία: ' + rkShort(p) + ' · ' + dm(dates[0]) + ' – ' + dm(dates[dates.length - 1]) + ' · ' + n;
  return (
    <Dialog size="lg" title={title} onClose={onClose} footer={footer}>
      <div className="cd__bar">
        <label className="field__label cd__lbl" htmlFor="cd-seat">
          Θέση (ίδια κάθε μέρα)
        </label>
        <Select
          id="cd-seat"
          value={k}
          onChange={(e) => {
            setK(e.target.value);
            setHand({});
          }}
        >
          {seats.map((x) => (
            <option key={x.k} value={x.k}>
              {x.label + ' · ' + x.short}
            </option>
          ))}
        </Select>
        <label className="check">
          <input
            type="checkbox"
            className="ui-check"
            checked={!warnToo}
            onChange={(e) => {
              setWarnToo(!e.target.checked);
              setHand({});
            }}
          />
          <span>Μόνο μέρες που μπορεί</span>
        </label>
      </div>
      <table className="cd__days">
        <thead>
          <tr>
            <th />
            <th>Μέρα</th>
            <th>{post ? post.short : ''} τώρα</th>
            <th>Για τον {shortName(p)}</th>
          </tr>
        </thead>
        <tbody>
          {plan.map((r) => (
            <tr key={r.date} className={cx(!on.has(r.date) && 'is-off')}>
              <td>
                <input
                  type="checkbox"
                  className="ui-check"
                  aria-label={'Μέρα ' + dm(r.date)}
                  checked={on.has(r.date)}
                  disabled={r.state === 'no'}
                  onChange={(e) => setHand({ ...hand, [r.date]: e.target.checked })}
                />
              </td>
              <td>
                {dayTxt(r.date)}
                {isHol(state.settings, r.date) ? ' · ΣΚ/αργία' : ''}
              </td>
              <td>
                {r.holder ? (
                  <span className="cd__held">{nameOf(state, r.holder)}</span>
                ) : (
                  <span className="kenh-tag">Κενή</span>
                )}
              </td>
              <DayState r={r} />
            </tr>
          ))}
        </tbody>
      </table>
      {warnDays.length > 0 && (
        <div className="field cd__why">
          <label className="field__label" htmlFor="cd-why">
            {'Αιτία (απαραίτητη για ' + warnDays.map((r) => dayTxt(r.date)).join(', ') + '· γράφεται στο Ιστορικό) *'}
          </label>
          <input id="cd-why" className="ui-input" value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
      )}
      {rows.some((r) => r.holder) && (
        <p className="note">Όσες μέρες έχουν ήδη κάποιον και τις τικάρεις, ο άλλος βγαίνει από τη θέση.</p>
      )}
      {pastDays.length > 0 && (
        <Alert tone="info">
          <label className="check">
            <input
              type="checkbox"
              className="ui-check"
              checked={unlock}
              onChange={(e) => setUnlock(e.target.checked)}
            />
            <span>Περασμένη μέρα ({pastDays.map((r) => dm(r.date)).join(', ')}): ξεκλείδωσέ την για διόρθωση</span>
          </label>
        </Alert>
      )}
    </Dialog>
  );
}

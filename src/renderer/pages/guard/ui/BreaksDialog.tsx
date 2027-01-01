// «Θέσεις που σπάνε κανόνα»: the list of the month, with a tick box for each seat, «Πήγαινε» and «Ξαναγέμισε τις N θέσεις».
// Purpose: `BreaksDialog` lists the seats (day, seat, person, reason), all ticked, and fills the ticked ones again with the
//   command `refillBroken` (one undo). «Πήγαινε» closes the list, goes to the day and opens the picker of the seat.
// Does NOT: find the seats (core/duty/ruleBreaks.ts, via `G.month`) or fill (the command).
// Owner layer: renderer/pages/guard. Why: the only list of these seats was mixed with other warnings in «Ημερολόγιο μήνα», and
//   each seat took 4 to 5 actions to change.
// Covering test: test/rule-breaks-ui.test.ts.
import { useState } from 'react';
import { dm, dow } from '../../../../shared/dates';
import type { RuleBreak } from '../../../../core/duty/ruleBreaks';
import { rkShort } from '../../../entities/person';
import { Button, Dialog } from '../../../shared/ui';
import { postsOn } from '../../../../shared/rules';
import { BREAK_TODAY, breakRange, breakSeatLabel } from '../model/breaksView';
import type { Guard } from '../model/useGuard';

const idOf = (r: RuleBreak) => r.date + '|' + r.key;

/** Props of {@link BreaksDialog}. */
export interface BreaksDialogProps {
  G: Guard;
}

/** The list dialog; `G.month` is not empty while it is open (it closes itself when the last seat is fixed). */
export function BreaksDialog({ G }: BreaksDialogProps) {
  const { month, state, pm, today, setBreaksOpen, setDate, setFold, setPickK, setTab, refillBroken, otherDuty, extras } = G;
  // P-218 (b): the paper of today is printed already, so today's seats start NOT ticked
  const [off, setOff] = useState<ReadonlySet<string>>(new Set(month.filter((r) => r.date === today).map(idOf)));
  const close = () => setBreaksOpen(false);
  const on = month.filter((r) => !off.has(idOf(r)));
  const go = (r: RuleBreak) => {
    close();
    setTab('posts');
    setDate(r.date);
    const post = postsOn(state.settings, r.date).find((x) => x.k === r.key);
    if (post) setFold((f) => ({ ...f, [post.block]: true }));
    setPickK(r.key);
  };
  const refill = async () => {
    close();
    await refillBroken(on);
  };
  const flip = (r: RuleBreak) =>
    setOff((o) => new Set(o.has(idOf(r)) ? [...o].filter((x) => x !== idOf(r)) : [...o, idOf(r)]));
  const days = month.map((r) => r.date);
  const title = month.length
    ? breakRange(
        dm(days[0]),
        dm(days[days.length - 1]),
        month.length,
        month.some((r) => r.left),
      )
    : 'Θέσεις που σπάνε κανόνα';
  return (
    <Dialog
      size="lg"
      title={title}
      onClose={close}
      footer={
        <>
          {!otherDuty && (
            <Button disabled={!on.length} why={!on.length ? 'Τίκαρε τουλάχιστον μία θέση' : ''} onClick={refill}>
              Ξαναγέμισε {on.length === month.length ? 'τις ' + on.length : 'τις ' + on.length + ' από ' + month.length}{' '}
              θέσεις
            </Button>
          )}
          <Button variant="outline" onClick={close}>
            Κλείσε
          </Button>
        </>
      }
    >
      {month.length === 0 ? (
        <p className="breaks__none">Καμία θέση δεν σπάει κανόνα.</p>
      ) : (
        <ul className="breaks__list">
          {month.map((r) => {
            const p = pm.get(r.pid);
            const seat = breakSeatLabel(postsOn(state.settings, r.date), r.key);
            return (
              <li key={idOf(r)} className="breaks__row">
                <label className="breaks__tick">
                  <input
                    type="checkbox"
                    checked={!off.has(idOf(r))}
                    onChange={() => flip(r)}
                    aria-label={dow(r.date) + ' ' + dm(r.date) + ' ' + seat}
                  />
                  <b>
                    {dow(r.date)} {dm(r.date)}
                  </b>
                </label>
                <span className="breaks__seat">
                  {seat} · {p ? rkShort(p) : '?'}
                </span>
                <span className="breaks__why">
                  {r.why}
                  {r.date === today && <small className="breaks__note">{BREAK_TODAY}</small>}
                </span>
                <Button size="sm" variant="outline" onClick={() => go(r)}>
                  Πήγαινε
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      {!!extras?.length && (
        <ul className="breaks__lines">
          {extras.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}

// The parts of «Αιτήσεις» for many requests: the bar «Έγκριση επιλεγμένων», the seats that emptied, the one question.
// Purpose: `ManyBar` (tick all waiting, «Έγκριση επιλεγμένων (N)»), `LostSeats` (a «Βρες αντικαταστάτη» for each seat that
//   is still empty after an approval) and `ManyAsk` (the question when an overlap or a past day is in the choice).
// Does NOT: approve anything by itself (the model's `goMany` does) or open the picker (the guard screen does, from the
//   route param `gseat`).
// Owner layer: renderer/widgets/requests. Why: P-106: six soldiers with the same leave took six approvals and the
//   sergeant had to remember five seats; RequestsCard.tsx stays under the size limit.
// Covering test: test/pr26-requests-many.test.ts.
import { dm } from '../../../../shared/dates';
import type { PersonRequest } from '../../../../shared/domain';
import { rkShort } from '../../../entities/person';
import { LeaveLines, OverOkDialog } from '../../../entities/leave-limit';
import { fnShown } from '../../../shared/lib/functions';
import { Alert, Button, Dialog } from '../../../shared/ui';
import { useState } from 'react';
import { blockedRequests, chargedNote, requestGate } from '../model/leaveGate';
import type { RequestsCardModel } from '../model/useRequestsCard';

/** Tick all the waiting requests, and approve the ticked ones with one press. */
export function ManyBar({ m }: { m: RequestsCardModel }) {
  const { waiting, many, tickAll, approveMany, hourFor, hourText, setHourText, badHour } = m;
  if (waiting.length < 2) return null;
  const all = many.length === waiting.length;
  return (
    <div className="req-many">
      <Button size="sm" variant="ghost" onClick={() => tickAll(!all)}>
        {all ? 'Καμία' : 'Διάλεξε όλες που περιμένουν (' + waiting.length + ')'}
      </Button>
      <Button
        size="sm"
        disabled={!many.length || badHour}
        data-tip="Διάλεξε πρώτα τις αιτήσεις με το τικ δίπλα στο όνομα"
        onClick={approveMany}
      >
        {'Έγκριση επιλεγμένων' + (many.length ? ' (' + many.length + ')' : '')}
      </Button>
      {hourFor && (
        <label className="req-many__hour" data-tip="Η ώρα που φεύγουν όσοι δεν έχουν ώρα αναχώρησης. Χωρίς ώρα δεν δουλεύει ο έλεγχος πριν από άδεια.">
          Ώρα αναχώρησης{' '}
          <input
            className="ui-input"
            size={6}
            aria-label="Ώρα αναχώρησης"
            value={hourText ?? hourFor}
            onChange={(e) => setHourText(e.target.value)}
          />
        </label>
      )}
    </div>
  );
}

/** After an approval: each seat that is still empty has its own «Βρες αντικαταστάτη», which opens that seat's picker. */
export function LostSeats({ m }: { m: RequestsCardModel }) {
  const { seatsNow, pm, nav } = m;
  if (!seatsNow.length) return null;
  return (
    <Alert tone="warn">
      <div className="req-lost">
        <b>
          {seatsNow.length === 1 ? 'Μία θέση έμεινε κενή' : seatsNow.length + ' θέσεις έμειναν κενές'} με τις εγκρίσεις
        </b>
        <ul>
          {seatsNow.map((x) => (
            <li key={x.date + x.k}>
              <span>
                {dm(x.date)} {x.label} · ήταν {pm.has(x.pid) ? rkShort(pm.get(x.pid)!) : '—'}
              </span>
              <Button size="sm" variant="outline" onClick={() => nav.go('guard', { guardDate: x.date, gseat: x.k })}>
                Βρες αντικαταστάτη
              </Button>
            </li>
          ))}
        </ul>
      </div>
    </Alert>
  );
}

/** The question before many approvals when a leave overlaps another or reaches days that are past already. */
export function ManyAsk({ m }: { m: RequestsCardModel }) {
  const { manyAsk, setManyAsk, goMany, pm } = m;
  if (!manyAsk) return null;
  const rs: PersonRequest[] = manyAsk;
  const charged = (r: PersonRequest) => {
    const words = chargedNote(m.state, r);
    return words ? ' · ' + words : '';
  };
  return (
    <Dialog
      role="alertdialog"
      title={'Έγκριση ' + rs.length + (rs.length === 1 ? ' αίτησης' : ' αιτήσεων')}
      onClose={() => setManyAsk(null)}
      footer={
        <>
          <Button variant="outline" data-autofocus="" onClick={() => setManyAsk(null)}>
            Άκυρο
          </Button>
          <Button
            onClick={() => {
              setManyAsk(null);
              goMany(rs);
            }}
          >
            Έγκριση παρ' όλα αυτά
          </Button>
        </>
      }
    >
      <p>
        Κάποιες από αυτές τις άδειες πέφτουν πάνω σε άλλη άδεια
        {fnShown(m.state.settings, 'guard') && ' ή σε μέρες που πέρασαν'}. Εγκρίνονται όλες μαζί:
      </p>
      <ul>
        {rs.map((r) => (
          <li key={r.id}>
            {pm.has(r.pid) ? rkShort(pm.get(r.pid)!) : '—'}
            {r.leave ? ' · άδεια ' + dm(r.leave.from) + (r.leave.to === r.leave.from ? '' : '–' + dm(r.leave.to)) : ''}
            {charged(r)}
          </li>
        ))}
      </ul>
    </Dialog>
  );
}

/**
 * G1 part 3: before many approvals, the leaves that go over a limit of a man with no permission are named. The others are
 * approved with «Έγκριση των υπολοίπων»; «Επίτρεψέ του…» gives the permission, and the list is made again from the new state.
 */
export function ManyBlock({ m }: { m: RequestsCardModel }) {
  const { manyBlock, setManyBlock, proceed, pm, state, today } = m;
  const [permit, setPermit] = useState<number | null>(null);
  if (!manyBlock) return null;
  const blocked = blockedRequests(state, manyBlock, today);
  const rest = manyBlock.filter((r) => !blocked.includes(r));
  return (
    <Dialog
      role="alertdialog"
      title="Κάποιες άδειες περνούν το όριο"
      description="Οι υπόλοιπες μπορούν να εγκριθούν. Αυτές δεν εγκρίνονται χωρίς άδεια να περάσει ο στρατιώτης το όριο."
      onClose={() => setManyBlock(null)}
      footer={
        <>
          <Button variant="outline" data-autofocus="" onClick={() => setManyBlock(null)}>
            Άκυρο
          </Button>
          <Button
            disabled={!rest.length}
            why="Καμία άδεια δεν μπορεί να εγκριθεί"
            onClick={() => {
              setManyBlock(null);
              proceed(rest);
            }}
          >
            {'Έγκριση ' + (blocked.length ? 'των υπολοίπων' : 'όλων') + ' (' + rest.length + ')'}
          </Button>
        </>
      }
    >
      {blocked.map((r) => {
        const g = requestGate(state, r, today);
        return g && pm.has(r.pid) ? <LeaveLines key={r.id} gate={g} onPermit={setPermit} /> : null;
      })}
      {permit !== null && <OverOkDialog pid={permit} onClose={() => setPermit(null)} />}
    </Dialog>
  );
}

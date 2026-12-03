// «Βάλε άλλον στη θέση του…» from the «Ημερολόγιο μήνα» (main #438, Michael 1/12), as the «Αλλαγή» of the Θέσεις.
// Purpose: `CalReplDialog`: the person picker with the checks of the seat; a blocked person needs a reason (and may move
//   from his other seat that day); a past day needs the unlock.
// Does NOT: write (model/useCalDuty.tsx).
// Owner layer: renderer/pages/people. Why: ported from main #438 in the rewrite design (PersonPicker, Alert, Button).
// Covering test: test/monthcal-assign.test.ts.
import { useState } from 'react';
import { calSeats } from '../../../../core/cadre/monthCal';
import { guardUnavailable } from '../../../../core/duty/dutyCheck';
import { pickPeople } from '../../../../core/duty/indexes';
import { postBy } from '../../../../core/duty/posts';
import type { ISODate } from '../../../../core/lib/dates';
import { postTxt } from '../../../../core/model/blocks';
import type { Person } from '../../../../core/model/person';
import { PersonPicker, rkShort } from '../../../entities/person';
import { useStore } from '../../../shared/model';
import { Alert, Button, Dialog, Why } from '../../../shared/ui';
import { dayTxt, nameOf } from '../model/calDutyView';
import type { CalArgs } from '../model/useCalDutyRun';

/** Props of {@link CalReplDialog}. */
export interface CalReplDialogProps {
  ask: { date: ISODate; k: string };
  onClose: () => void;
  onGo: (a: CalArgs) => void;
}

/** The dialog. */
export function CalReplDialog({ ask, onClose, onGo }: CalReplDialogProps) {
  const { state, today } = useStore();
  const { date, k } = ask;
  const post = postBy(state, k)!;
  const was = state.guards[date]?.[k];
  const [blk, setBlk] = useState<{ p: Person; why: string } | null>(null);
  const [reason, setReason] = useState('');
  const [unlock, setUnlock] = useState(false);
  const [mv, setMv] = useState(false);
  const other = blk ? calSeats(state, blk.p.id, date, date).find((x) => x.k !== k)?.k : undefined;
  const past = date < today;
  const go = (pid: number, why?: string, move?: string) =>
    onGo({ date, k, pid, ...(why ? { reason: why } : {}), ...(move ? { move } : {}) });
  const need = past && !unlock ? 'Περασμένη μέρα: ξεκλείδωσέ την πρώτα' : '';
  const people = pickPeople(state);
  const footer = (
    <>
      <Button variant="outline" onClick={onClose}>
        Άκυρο
      </Button>
      {blk && (
        <>
          <Why text={need || (!reason.trim() ? 'Λείπει: Αιτία' : '')} />
          <Button
            disabled={!reason.trim() || !!need}
            why={need || 'Λείπει: Αιτία'}
            onClick={() => go(blk.p.id, reason.trim(), mv ? other : undefined)}
          >
            Βάλ' τον
          </Button>
        </>
      )}
    </>
  );
  return (
    <Dialog
      title={'Βάλε άλλον στη θέση ' + post.short + ' · ' + dayTxt(date)}
      description={was ? 'Τώρα: ' + nameOf(state, was) : undefined}
      onClose={onClose}
      footer={footer}
    >
      <PersonPicker
        id="cd-p"
        autoFocus
        placeholder={was ? 'Αντί για ' + nameOf(state, was) + '…' : 'Διάλεξε άτομο…'}
        date={date}
        people={people.filter((q) => q.id !== was)}
        unavailable={(q: Person) => guardUnavailable(state, date, q.id, k)}
        onBlocked={(q: Person, why: string) => setBlk({ p: q, why })}
        onChange={(id) => {
          if (!need) go(id);
          else setBlk({ p: people.find((q) => q.id === id)!, why: '' });
        }}
      />
      {blk && (
        <div className="cd__blk">
          <Alert tone="warn">
            <span>
              <b>{rkShort(blk.p)}</b>: {blk.why || 'Περασμένη μέρα'}
            </span>
          </Alert>
          <div className="field">
            <label className="field__label" htmlFor="cd-why">
              Αιτία (απαραίτητη, γράφεται στο Ιστορικό) *
            </label>
            <input
              id="cd-why"
              className="ui-input"
              data-autofocus=""
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
          {other && (
            <label className="check">
              <input type="checkbox" className="ui-check" checked={mv} onChange={(e) => setMv(e.target.checked)} />
              <span>Μετακίνησέ τον από {postTxt(postBy(state, other)!)}</span>
            </label>
          )}
        </div>
      )}
      {past && (
        <div className="cd__blk">
          <Alert tone="info">
            <label className="check">
              <input
                type="checkbox"
                className="ui-check"
                checked={unlock}
                onChange={(e) => setUnlock(e.target.checked)}
              />
              <span>Περασμένη μέρα: ξεκλείδωσέ την για διόρθωση</span>
            </label>
          </Alert>
        </div>
      )}
    </Dialog>
  );
}

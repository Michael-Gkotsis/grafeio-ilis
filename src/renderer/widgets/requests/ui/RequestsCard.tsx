// «5. Αιτήσεις (μέρα)»: the soldiers' requests of the day, numbered as they come out in the ΗΚΑΙ.
// Purpose: `RequestsCard`: every request waits for «Εγκρίθηκε» or «Απορρίφθηκε» (1/11); a leave request with the
//   approval becomes a leave (the ΗΚΑΙ keeps only the request). Old ones without an answer (old) do not count.
// Does NOT: write the commands (model/useRequestsCard.ts does) or edit a request (ui/RequestDialog.tsx does).
// Owner layer: renderer/widgets/requests. Why: moved verbatim from screens/other.ts (Phase 6.0).
// Covering test: test/screens-main.test.ts, test/requests.test.ts.
import { addDays, dm } from '../../../../shared/dates';
import type { PersonRequest } from '../../../../shared/domain';
import { reqWhat } from '../../../../shared/hkaiText';
import { upperOrd } from '../../../../shared/text';
import { HK } from '../../../../shared/unit';
import { OfficeTag, RkName, rkShort } from '../../../entities/person';
import { fnShown } from '../../../shared/lib/functions';
import { useReadOnly, Writable } from '../../../shared/model';
import { Badge, Button, Card } from '../../../shared/ui';
import { useRequestsCard, type RequestsCardModel } from '../model/useRequestsCard';
import { ApproveDialog } from './ApproveDialog';
import { asksFirst, dutyNote, seatLosses, takenNote } from '../model/duties';
import { chargedNote } from '../model/leaveGate';
import { RequestDialog } from './RequestDialog';
import { LostSeats, ManyAsk, ManyBar, ManyBlock } from './RequestsMany';

/** Props of `RequestsCard`. */
export interface RequestsCardProps {
  /** ISODate of the ΗΚΑΙ whose requests are listed. */
  date: string;
}

/** The badge after the sentence: approved, leave cancelled, rejected, waiting, or old without an answer. */
function decisionBadges(m: RequestsCardModel, r: PersonRequest) {
  const hkai = fnShown(m.state.settings, 'hkai');
  const gone = r.leave && r.decision === 'ok' && !(r.sid && m.state.statuses.some((x) => x.id === r.sid));
  return (
    <>
      {r.decision === 'ok' && (
        <>
          {' '}
          <Badge
            tone="ok"
            data-tip={
              !r.leave
                ? 'Εγκρίθηκε από τον Διοικητή'
                : hkai
                  ? 'Έγινε άδεια· στην ' + HK() + ' μένει μόνο η αίτηση'
                  : 'Έγινε άδεια'
            }
          >
            Εγκρίθηκε {dm(r.decided!)}
          </Badge>
        </>
      )}
      {gone && (
        <>
          {' '}
          <Badge tone="bad" data-tip="Η άδεια ακυρώθηκε ή διαγράφηκε μετά την έγκριση· η αίτηση έμεινε εγκεκριμένη">
            η άδεια ακυρώθηκε
          </Badge>
        </>
      )}
      {r.decision === 'no' && (
        <>
          {' '}
          <Badge tone="bad">Απορρίφθηκε {dm(r.decided!)}</Badge>
        </>
      )}
      {!r.decision &&
        (r.old ? (
          <>
            {' '}
            <Badge
              tone="outline"
              data-tip="Από πριν την έγκριση σε όλες τις αιτήσεις· δεν μετρά στις αιτήσεις που περιμένουν"
            >
              χωρίς απάντηση (παλιά)
            </Badge>
          </>
        ) : (
          <>
            {' '}
            <Badge tone="warn">Περιμένει απάντηση</Badge>
          </>
        ))}
    </>
  );
}

/** The buttons of a request: answer, take the answer back or change, and delete. */
function requestActions(m: RequestsCardModel, r: PersonRequest) {
  const { decide, approve, setEdit, del } = m;
  return (
    <Writable>
    <span className="hk-req__acts">
      {!r.decision && (
        <>
          <Button
            size="sm"
            onClick={() => (r.leave ? approve(r) : decide(r, true))}
            data-tip={
              !r.leave
                ? 'Ο Διοικητής ενέκρινε την αίτηση'
                : fnShown(m.state.settings, 'hkai')
                  ? 'Γίνεται άδεια· στην ' + HK() + ' μένει μόνο η αίτηση, δεν ξαναγράφεται'
                  : 'Γίνεται άδεια'
            }
          >
            Εγκρίθηκε
          </Button>
          <Button size="sm" variant="outline" onClick={() => decide(r, false)}>
            Απορρίφθηκε
          </Button>
        </>
      )}
      {r.decision ? (
        <Button size="sm" variant="ghost" onClick={() => decide(r, null)}>
          Αναίρεση απόφασης
        </Button>
      ) : (
        <Button size="sm" variant="ghost" onClick={() => setEdit(r)}>
          Αλλαγή
        </Button>
      )}
      <Button size="sm" variant="ghost" onClick={() => del(r)}>
        Σβήσε
      </Button>
    </span>
    </Writable>
  );
}

/** Under a waiting leave request: the duties it would empty, and the days of that leave the man has this year. */
function requestNotes(m: RequestsCardModel, r: PersonRequest) {
  if (r.decision || !r.leave) return null;
  const duty = fnShown(m.state.settings, 'guard') ? dutyNote(seatLosses(m.state, r, m.today)) : '';
  const taken = takenNote(m.state, r);
  // ticked for «Έγκριση επιλεγμένων»: there is no window for each, so the row says what will be charged
  const charged = m.ticked.has(r.id) ? chargedNote(m.state, r) : '';
  return (
    <>
      {duty && <span className="req-note req-note--duty">{duty}</span>}
      {taken && <span className="req-note">{taken}</span>}
      {charged && <span className="req-note">{charged}</span>}
    </>
  );
}

/** One request: the sentence, its badge and its buttons. `showDate` adds the day (requests of other days). */
function requestItem(m: RequestsCardModel, r: PersonRequest, showDate: boolean, readOnly: boolean) {
  const p = m.pm.get(r.pid)!;
  return (
    <li key={r.id}>
      <div className="hk-req__row">
        <span>
          {!r.decision && !readOnly && (
            <input
              type="checkbox"
              className="ui-check req-tick"
              aria-label={'Διάλεξε την αίτηση του ' + rkShort(p)}
              checked={m.ticked.has(r.id)}
              onChange={() => m.flip(r.id)}
            />
          )}
          {showDate && <span className="num">{dm(r.date)} </span>}
          <button type="button" className="linkish" onClick={() => m.nav.openPerson(p.id)}>
            <RkName p={p} />
          </button>
          <OfficeTag sub={p.sub} />{' '}
          αιτείται {upperOrd(reqWhat(r, m.state.settings.lists))}.{decisionBadges(m, r)}
          {requestNotes(m, r)}
        </span>
        {requestActions(m, r)}
      </div>
    </li>
  );
}

/** Requests of other days that wait for an answer, and the old ones without an answer below them. */
function otherDays(m: RequestsCardModel, readOnly: boolean) {
  const { other, waitN } = m;
  return (
    other.length > 0 && (
      <div className="field" style={{ marginTop: '10px' }}>
        <span className="field__label">
          Αιτήσεις άλλων ημερών που περιμένουν απάντηση
          {waitN < other.length ? (waitN ? ' και παλιές χωρίς απάντηση' : ': μόνο παλιές χωρίς απάντηση') : ''}
        </span>
        <ul className="hk-req" style={{ listStyle: 'none', paddingLeft: 0 }}>
          {other.map((r) => requestItem(m, r, true, readOnly))}
        </ul>
      </div>
    )
  );
}

export function RequestsCard({ date }: RequestsCardProps) {
  const m = useRequestsCard(date);
  const readOnly = useReadOnly();
  const { today, list, edit, setEdit, ask, setAsk, decide } = m;
  const hkai = fnShown(m.state.settings, 'hkai');
  return (
    <Card
      title={(hkai ? '5. ' : '') + 'Αιτήσεις (' + (date === today ? 'σήμερα' : dm(date)) + ')'}
      actions={
        <Writable>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setEdit({ date, leave: { type: 'LEAVE', from: addDays(date, 1), to: addDays(date, 1) } })}
          >
            + Αίτηση άδειας
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setEdit({ date })}>
            + Άλλη αίτηση
          </Button>
        </Writable>
      }
    >
      <Writable>
      <ManyBar m={m} />
      </Writable>
      {/* «Βρες αντικαταστάτη» opens «Υπηρεσίες», a screen a read-only office does not have (Office levels 1.7) */}
      <Writable>{fnShown(m.state.settings, 'guard') && <LostSeats m={m} />}</Writable>
      {list.length ? (
        <ol className="hk-req">{list.map((r) => requestItem(m, r, false, readOnly))}</ol>
      ) : (
        <p className="note" style={{ margin: 0 }}>
          Καμία αίτηση για {dm(date)}.{hkai && <> Γράφονται στην {HK()} ως «1. ΣΤΡ (ΠΖ) … : ΑΙΤΕΙΤΑΙ …».</>} Γράφονται
          μία φορά· με το «Εγκρίθηκε» η άδεια μπαίνει στις Άδειες χωρίς να ξαναγραφτεί.
        </p>
      )}
      {otherDays(m, readOnly)}
      <ManyAsk m={m} />
      <ManyBlock m={m} />
      {edit && <RequestDialog req={edit} onClose={() => setEdit(null)} />}
      {ask && (
        <ApproveDialog
          r={ask.r}
          plan={ask.plan}
          onClose={() => setAsk(null)}
          hour={ask.hour}
          needsOk={asksFirst(ask.plan, fnShown(m.state.settings, 'guard'))}
          onGo={(top: boolean, fromTime?: string, free?: number) => {
            const r = ask.r;
            setAsk(null);
            decide(r, true, top, fromTime, free);
          }}
        />
      )}
    </Card>
  );
}

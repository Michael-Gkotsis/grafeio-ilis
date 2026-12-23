// «Νέα αίτηση» / «Αίτηση άδειας» / «Αλλαγή αίτησης»: from the ΗΚΑΙ or from a soldier's card (`req.pid`).
// Purpose: `RequestDialog`: who, which ΗΚΑΙ day, a leave (kind, dates, optional times and destination) and the text.
// Does NOT: answer the request (ui/RequestsCard.tsx does) or word the line (model/line.ts does).
// Owner layer: renderer/widgets/requests. Why: moved verbatim from screens/other.ts (Phase 6.0); the soldier's card
//   opens it too.
// Covering test: test/screens-dialogs-forms.test.ts, test/ux-names.test.ts, test/requests.test.ts.
import type { ChangeEvent, KeyboardEvent } from 'react';
import { dm, dow } from '../../../../shared/dates';
import { fullName, type PersonRequest } from '../../../../shared/domain';
import { destNote } from '../../../../shared/hkaiText';
import { HK } from '../../../../shared/unit';
import { PersonPicker, RkName } from '../../../entities/person';
import { PreField, PreTimeSlot, type PrePatch } from '../../../entities/status';
import {
  Button,
  DateField,
  DateRangeField,
  Dialog,
  Segmented,
  Select,
  TimeField,
  Why,
  type ValueEvent,
} from '../../../shared/ui';
import { dutyShows } from '../../../shared/lib/dutyShows';
import { useRequestDialog, type RequestDialogModel } from '../model/useRequestDialog';
import { HON } from '../model/view';

/** Props of `RequestDialog`. */
export interface RequestDialogProps {
  /** A new request (`date`, maybe `pid`) or an existing one to change (`id`). */
  req: Partial<PersonRequest>;
  onClose: () => void;
}

/** «Τι αιτείται», «Ποιος» and the ΗΚΑΙ day. */
function whoFields(m: RequestDialogModel) {
  const { req, f, setF, p } = m;
  return (
    <>
      {/* with «Άδειες» closed a new request is never a leave; a stored leave request keeps its choice */}
      {(!!req.leave || dutyShows(m.state.settings).leave) && (
        <div className="field">
          <span className="field__label">Τι αιτείται</span>
          <Segmented
            value={f.isLeave ? 'leave' : 'other'}
            onChange={(v: string) => setF({ ...f, isLeave: v === 'leave' })}
            items={[
              { value: 'leave', label: 'Άδεια' },
              { value: 'other', label: 'Κάτι άλλο' },
            ]}
          />
        </div>
      )}
      <div className="field">
        <label className="field__label" htmlFor="rq-p">
          Ποιος
        </label>
        {p ? (
          <div className="field-row">
            <b>
              <RkName p={p} fn={fullName} />
            </b>
            {!req.pid && (
              <Button size="sm" variant="ghost" onClick={() => setF({ ...f, pid: null })}>
                Άλλος
              </Button>
            )}
          </div>
        ) : (
          <PersonPicker id="rq-p" autoFocus={true} onChange={(pid: number) => setF({ ...f, pid })} />
        )}
      </div>
      <div className="field">
        <label className="field__label" htmlFor="rq-d">
          {dutyShows(m.state.settings).hkai ? 'Ημερομηνία ' + HK() : 'Ημερομηνία'}
        </label>
        <DateField
          id="rq-d"
          className="ui-input"
          value={f.date}
          onChange={(e: ValueEvent) => e.target.value && setF({ ...f, date: e.target.value })}
        />
      </div>
    </>
  );
}

/** The line under «Κατεύθυνση»: where the text is written. */
function destHelp({ state, f }: RequestDialogModel) {
  if (!dutyShows(state.settings).hkai) return 'Προαιρετικό · φαίνεται στις Άδειες.';
  const kind = f.kind === HON ? undefined : f.kind;
  return destNote({ type: f.kind === HON ? 'HON' : 'LEAVE', kind }, f.dest, state.settings.lists);
}

/** The leave kinds; the rare ready ones last, under «Σπάνιες». */
function kindField({ kinds, rare, f, setF }: RequestDialogModel) {
  return (
    <div className="field">
      <label className="field__label" htmlFor="rq-k">
        Είδος άδειας
      </label>
      <Select
        id="rq-k"
        className="ui-input"
        value={f.kind}
        onChange={(e: ValueEvent) => setF({ ...f, kind: e.target.value })}
      >
        {kinds.map((k) => (
          <option key={k} value={k}>
            {k}
          </option>
        ))}
        {rare.length > 0 && (
          <optgroup label="Σπάνιες">
            {rare.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </optgroup>
        )}
      </Select>
    </div>
  );
}

/** The leave part: kind, dates, optional times and destination (only for «Άδεια»). */
function leaveFields(m: RequestDialogModel) {
  const { state, f, setF } = m;
  return (
    <>
      {kindField(m)}
      <DateRangeField from={f.from} to={f.to} onChange={(from: string, to: string) => setF({ ...f, from, to })} />
      <div className="field">
        <div className="field-row">
          {f.pre ? (
            <PreTimeSlot label="Ώρα αναχώρησης" />
          ) : (
            <TimeField
              id="rq-out"
              label="Ώρα αναχώρησης"
              value={f.fromTime}
              onChange={(v: string) => setF({ ...f, fromTime: v })}
              help={'Προαιρετικό · ' + dow(f.from) + ' ' + dm(f.from)}
            />
          )}
          <TimeField
            id="rq-in"
            label="Ώρα επιστροφής"
            value={f.toTime}
            onChange={(v: string) => setF({ ...f, toTime: v })}
            help={'Προαιρετικό · ' + dow(f.to) + ' ' + dm(f.to)}
          />
        </div>
        <span className="field__help">
          {dutyShows(state.settings).hkai
            ? 'Αν μπουν, γράφονται στην αίτηση της ' + HK() + ' και περνούν στην άδεια με το «Εγκρίθηκε».'
            : 'Αν μπουν, περνούν στην άδεια με το «Εγκρίθηκε».'}{' '}
          Κενές = ολόκληρες μέρες.
        </span>
      </div>
      <PreField
        id="rqpre"
        first={f.from}
        to={f.to}
        on={f.pre}
        date={f.preDate}
        time={f.preTime}
        onChange={(patch: PrePatch) => setF({ ...f, ...patch })}
      />
      <div className="field">
        <label className="field__label" htmlFor="rq-dest">
          Κατεύθυνση (προαιρετικό)
        </label>
        <input
          id="rq-dest"
          className="ui-input"
          placeholder="π.χ. Κόρινθος"
          value={f.dest}
          onChange={(e: ChangeEvent<HTMLInputElement>) => setF({ ...f, dest: e.target.value })}
        />
        <span className="field__help">{destHelp(m)}</span>
      </div>
    </>
  );
}

/** The text of the request, with the line it writes in the ΗΚΑΙ under it. */
function textField(m: RequestDialogModel) {
  const { f, setF, p, save, line } = m;
  return (
    <div className="field">
      <label className="field__label" htmlFor="rq-t">
        {f.isLeave ? 'Αιτιολόγηση (προαιρετικό)' : 'Αιτείται'}
      </label>
      <input
        id="rq-t"
        className="ui-input"
        placeholder={f.isLeave ? 'π.χ. για οικογενειακούς λόγους' : 'π.χ. μετάθεση στην 2η ΕΠΧΙΑ'}
        value={f.text}
        data-autofocus={p ? '' : undefined}
        onChange={(e: ChangeEvent<HTMLInputElement>) => setF({ ...f, text: e.target.value })}
        onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            save();
          }
        }}
      />
      <span className="field__help">
        {line ||
          (f.isLeave
            ? dutyShows(m.state.settings).hkai
              ? 'Γράφεται μία φορά, στις αιτήσεις. Όταν εγκριθεί, γίνεται άδεια χωρίς να ξαναγραφτεί στην ' + HK() + '.'
              : 'Όταν εγκριθεί, γίνεται άδεια.'
            : 'Γράψε μόνο το τι ζητά· το «αιτείται» και η τελεία μπαίνουν μόνα τους.')}
      </span>
    </div>
  );
}

export function RequestDialog({ req, onClose }: RequestDialogProps) {
  const m = useRequestDialog(req, onClose);
  const { f, dirty, ok, miss, save } = m;
  return (
    <Dialog
      title={req.id ? 'Αλλαγή αίτησης' : f.isLeave ? 'Αίτηση άδειας' : 'Νέα αίτηση'}
      description={
        dutyShows(m.state.settings).hkai ? 'Γράφεται στην ' + HK() + ' της ημέρας, στο «5. ΑΙΤΗΣΕΙΣ».' : undefined
      }
      onClose={onClose}
      dirty={dirty && 'Η αίτηση δεν αποθηκεύτηκε. Αν κλείσεις, χάνεται.'}
      footer={
        <>
          <Why text={miss} />
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button disabled={!ok} why={miss} onClick={save}>
            Αποθήκευση
          </Button>
        </>
      }
    >
      {whoFields(m)}
      {f.isLeave && leaveFields(m)}
      {textField(m)}
    </Dialog>
  );
}

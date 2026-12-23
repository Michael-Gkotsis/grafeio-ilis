// The «Ώρες» dialog of an existing leave, hospital or ΣΤΕΠ stay (times, and the direction of a leave).
// Purpose: `LeaveTimesDialog` fixes the times of a status that has none yet (e.g. it came from the Excel without times).
// Does NOT: end a leave (see LeaveEndDialog) or re-plan the duties itself (the `setTimes` command does).
// Owner layer: renderer/features/leave-end. Why: moved verbatim from screens/people.ts (Phase 5.3b); it is opened
// next to LeaveEndDialog from the person sheet and the leaves list.
// Covering test: test/screens-dialogs-forms.test.ts.
import { useState, type ChangeEvent } from 'react';
import { dm, dow } from '../../../../shared/dates';
import { TYPES, type Status, type TypeKey } from '../../../../shared/domain';
import { lvStart, normTime, timeNames, timesTxt } from '../../../../shared/hours';
import { statusLbl } from '../../../../shared/ranks';
import { personMap } from '../../../../shared/rules';
import { rkFull, rkShort } from '../../../entities/person';
import { PreField, PreTimeSlot, openDestNote, preOfDraft, type PrePatch } from '../../../entities/status';
import { fnShown } from '../../../shared/lib/functions';
import { timesHelp } from '../../../shared/lib/timesHelp';
import { useStore } from '../../../shared/model';
import { Alert, Button, Dialog, TimeField, useToast } from '../../../shared/ui';

/** Props of `LeaveTimesDialog`. `st` is the stored status whose times are fixed. */
export interface LeaveTimesDialogProps {
  st: Status;
  onClose: () => void;
}

type TimesForm = { fromTime: string; toTime: string; dest: string } & Required<PrePatch>;

/** The state and the save of the dialog; the hooks run in the same order as they did in the single component. */
function useLeaveTimes(st: Status, onClose: () => void) {
  const { state, run, undoMark } = useStore();
  const toast = useToast();
  const p = personMap(state.people).get(st.pid)!;
  const tn = timeNames(st.type),
    what = TYPES[st.type as TypeKey].cat === 'abs' ? 'άδειας' : TYPES[st.type as TypeKey].label;
  // early departure (Michael 28/11): only a leave or honorary leave; then the time of `from` is the early departure
  // time and the official «Από» is `lvStart`
  const pre0 = preOfDraft(st),
    isLv = st.type === 'LEAVE' || st.type === 'HON',
    first = lvStart(st);
  const [f, setF] = useState<TimesForm>({
    fromTime: pre0.fromTime,
    toTime: st.toTime || '',
    dest: st.dest || '',
    pre: pre0.pre,
    preDate: pre0.preDate,
    preTime: pre0.preTime,
  });
  const abs = TYPES[st.type as TypeKey].cat === 'abs';
  const preOn = isLv && f.pre;
  const [err, setErr] = useState<string | null>(null);
  const edit = (x: Partial<TimesForm>) => {
    setF({ ...f, ...x });
    setErr(null);
  };
  const save = async () => {
    const a = normTime(preOn ? f.preTime : f.fromTime),
      b = normTime(f.toTime);
    if (a == null || b == null) {
      const which = a == null ? (preOn ? 'προαναχώρησης' : tn.fromG) : tn.toG;
      setErr('Η ώρα ' + which + ' δεν διαβάζεται. Γράψε π.χ. 14:00 ή άφησέ την κενή.');
      return;
    }
    if (preOn && (!f.preDate || f.preDate >= first)) {
      setErr('Η ημερομηνία προαναχώρησης πρέπει να είναι πριν από την πρώτη μέρα της άδειας (' + dm(first) + ').');
      return;
    }
    const pre = isLv ? { preFrom: preOn ? f.preDate : '' } : {};
    if (
      !(await run(
        { t: 'setTimes', id: st.id, fromTime: a, toTime: b, ...pre, ...(abs ? { dest: f.dest } : {}) },
        false,
      ))
    )
      return;
    onClose();
    toast({
      text:
        'Ώρες ' +
        what +
        ' ' +
        rkShort(p) +
        ': ' +
        (timesTxt({ type: st.type, fromTime: a, toTime: b, open: st.open }) || 'χωρίς ώρες') +
        (abs && f.dest.trim() ? ' · κατεύθυνση ' + f.dest.trim() : ''),
      actions: [undoMark()],
    });
  };
  return { state, p, tn, what, f, abs, err, edit, save, isLv, preOn, first };
}

/** The «Κατεύθυνση» field, only for a leave. */
function destField(st: Status, d: ReturnType<typeof useLeaveTimes>) {
  return (
    <div className="field">
      <label className="field__label" htmlFor="lt-dest">
        Κατεύθυνση (προαιρετικό)
      </label>
      <input
        id="lt-dest"
        className="ui-input"
        placeholder="π.χ. Κόρινθος"
        value={d.f.dest}
        onChange={(e: ChangeEvent<HTMLInputElement>) => d.edit({ dest: e.target.value })}
      />
      <span className="field__help">{openDestNote(d.state.settings, st, d.f.dest)}</span>
    </div>
  );
}

/** Ώρες μιας άδειας (νοσοκομείου, ΣΤΕΠ) που υπάρχει ήδη (π.χ. ήρθε από το Excel χωρίς ώρες). */
export function LeaveTimesDialog({ st, onClose }: LeaveTimesDialogProps) {
  const d = useLeaveTimes(st, onClose);
  const { state, p, tn, what, f, abs, err, edit, save, isLv, preOn, first } = d;
  return (
    <Dialog
      title={abs ? 'Ώρες και κατεύθυνση' : 'Ώρες ' + what}
      description={
        rkFull(p) +
        ' · ' +
        statusLbl(st, state.settings.lists) +
        ' ' +
        dm(first) +
        (st.to !== first ? '–' + dm(st.to) : '')
      }
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button onClick={save}>Αποθήκευση</Button>
        </>
      }
    >
      <div className="field-row">
        {preOn ? (
          <PreTimeSlot label={'Ώρα ' + tn.fromG} />
        ) : (
          <TimeField
            id="lt-out"
            label={'Ώρα ' + tn.fromG}
            value={f.fromTime}
            onChange={(v: string) => edit({ fromTime: v })}
            help={dow(first) + ' ' + dm(first)}
          />
        )}
        {!st.open && (
          <TimeField
            id="lt-in"
            label={'Ώρα ' + tn.toG}
            value={f.toTime}
            onChange={(v: string) => edit({ toTime: v })}
            help={dow(st.to) + ' ' + dm(st.to)}
          />
        )}
      </div>
      {fnShown(state.settings, 'guard') ? (
        <span className="field__help">
          {timesHelp(state.rules, state.settings)} Υπηρεσίες που δεν γίνονται πια με τις νέες ώρες αδειάζουν.
        </span>
      ) : (
        <span className="field__help">{timesHelp(state.rules, state.settings)}</span>
      )}
      {isLv && !st.open && (
        <PreField
          id="ltpre"
          first={first}
          to={st.to}
          on={f.pre}
          date={f.preDate}
          time={f.preTime}
          onChange={(patch: PrePatch) => edit(patch)}
        />
      )}
      {abs && destField(st, d)}
      {err && (
        <Alert tone="bad">
          <span>{err}</span>
        </Alert>
      )}
    </Dialog>
  );
}

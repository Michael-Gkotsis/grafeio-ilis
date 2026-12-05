// Έντυπα: «Βγάλε…», the dialog before a form comes out: which day (when the form asks) and which random people (with
// ✕, «Ποτέ» and «Ξανά τυχαία»).
// Purpose: `RunDialog`.
// Does NOT: make the file (model/useRunReport.tsx) or draw the people (model/usePick.ts).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts; htm became TSX with the same markup.
// Covering test: test/screens-dialogs-forms.test.ts, test/reports-flow.test.ts.
import { useMemo, useState } from 'react';
import { outPlan, pickText, repDate, type Report } from '../../../../shared/reports';
import { hasVals, noPeople } from '../../../../shared/values';
import { HeadPick } from '../../../entities/doc-head';
import { useStore } from '../../../shared/model';
import { Button, DateField, Dialog, Icon, Segmented, useToast } from '../../../shared/ui';
import { repsOf } from '../model/text';
import { usePick } from '../model/usePick';
import { useRunReport } from '../model/useRunReport';
import { PickList } from './PickList';

/** Props of `RunDialog`. */
export interface RunDialogProps {
  r: Report;
  /** The main button prints (the form goes to the printer, or the user pressed «Τύπωσε»). */
  print: boolean;
  /** The header picked for this time only. */
  hid?: string;
  /** The draw and the day the form page already showed: kept instead of a new draw. */
  init?: { ids: (number | string)[]; d: string };
  onClose: () => void;
  /** The form came out. */
  onDone: () => void;
}

/** The dialog «Βγάλε…»: the day, the header of this time, how many, the list of who is in, and what will happen. */
export function RunDialog({ r, print, hid: hid0, init, onClose, onDone }: RunDialogProps) {
  const { state, today, tomorrow, run } = useStore();
  const runReport = useRunReport();
  const toast = useToast();
  const [d, setD] = useState(init?.d || repDate(r, today));
  const [n, setN] = useState(r.pick.n || 10);
  const [hid, setHid] = useState<string | undefined>(hid0);
  const [never, setNever] = useState<number[]>(r.pick.never || []);
  const rr = useMemo(() => ({ ...r, pick: { ...r.pick, n, never } }), [r, n, never]);
  // «Ποτέ»: he leaves now, and the form keeps it for the next times
  const onNever = async (id: number) => {
    const nv = [...never, id];
    setNever(nv);
    const reps = repsOf(state);
    const cur = reps.find((x) => x.id === r.id);
    if (!cur) return;
    const who = state.people.find((x) => x.id === id);
    if (
      await run(
        {
          t: 'setSettings',
          settings: {
            reports: reps.map((x) =>
              x.id === r.id
                ? { ...x, pick: { ...x.pick, never: nv, always: (x.pick.always || []).filter((y) => y !== id) } }
                : x,
            ),
          },
          text: 'Ποτέ στο έντυπο «' + r.name + '»',
        },
        false,
      )
    )
      toast({
        text:
          (who ? who.last + ' ' + who.first : 'Αυτός') +
          ': δεν θα μπαίνει ποτέ στο «' +
          r.name +
          '». Το αλλάζεις από «Άλλαξε» › Ποιοι μπαίνουν.',
      });
  };
  const p = usePick(rr, d, init?.ids);
  const out = async (pr: boolean) => {
    const ids = p.rows.map((x) => x.id);
    if (await runReport(state, rr, ids, d, pr, false, false, hid)) onDone();
  };
  return (
    <Dialog
      size="lg"
      title={r.name}
      description={pickText(rr, state)}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button
            variant={print ? 'default' : 'outline'}
            disabled={!p.rows.length && !hasVals(r)}
            why="Δεν μπαίνει κανείς με αυτές τις επιλογές"
            onClick={() => out(true)}
          >
            {Icon.print}Τύπωσε
          </Button>
          {!print && (
            <Button
              disabled={!p.rows.length && !hasVals(r)}
              why="Δεν μπαίνει κανείς με αυτές τις επιλογές"
              onClick={() => out(false)}
            >
              Βγάλε το Excel
            </Button>
          )}
        </>
      }
    >
      <div className="field-row">
        <div className="field">
          <span className="field__label">Για ποια μέρα</span>
          <div className="rep-inline">
            <Segmented
              small={true}
              value={d === today ? 't' : d === tomorrow ? 'm' : 'x'}
              onChange={(v) => setD(v === 't' ? today : v === 'm' ? tomorrow : d)}
              items={[
                { value: 't', label: 'Σήμερα' },
                { value: 'm', label: 'Αύριο' },
                { value: 'x', label: 'Άλλη' },
              ]}
            />
            <DateField
              className="ui-input rep-date"
              aria-label="Ημερομηνία"
              value={d}
              onChange={(e) => e.target.value && setD(e.target.value)}
            />
          </div>
        </div>
        <HeadPick form="reports" own={r.hdId} value={hid} onChange={setHid} hint={true} id="run-head" />
        {r.pick.mode !== 'all' && (
          <div className="field" style={{ flex: 'none', width: '120px' }}>
            <label className="field__label" htmlFor="run-n">
              Πόσοι
            </label>
            <input
              id="run-n"
              type="number"
              min="1"
              className="ui-input"
              value={n}
              onChange={(e) => setN(Math.max(1, +e.target.value || 1))}
            />
          </div>
        )}
      </div>
      {!noPeople(r) && <PickList p={p} kind={r.kind} onNever={onNever} />}
      <p className="note">
        {p.random || p.manual ? 'Βγαίνουν ακριβώς αυτοί που βλέπεις. ' : ''}
        {outPlan(state, { ...rr, out: print ? 'print' : rr.out }, p.rows, d).text}
      </p>
    </Dialog>
  );
}

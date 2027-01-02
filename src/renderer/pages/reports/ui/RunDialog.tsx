// Έντυπα: «Βγάλε…», the dialog before a form comes out. Numbered questions: for which day, with which header (when the
// form has more than one), and who is in (how many, the list with ✕, «Ποτέ» and «Ξανά τυχαία»).
// Purpose: `RunDialog`.
// Does NOT: make the file (model/useRunReport.tsx) or draw the people (model/usePick.ts).
// Owner layer: renderer/pages/reports. Why: one question on a line with its number, and the buttons with the words of
//   the glossary (Έντυπα redesign, plan section 5, picture 21).
// Covering test: test/screens-dialogs-forms.test.ts, test/reports-flow.test.ts.
import { useMemo, useState, type ReactNode } from 'react';
import { dm } from '../../../../shared/dates';
import { headPickOf, headPickShown } from '../../../../shared/docHead';
import { outPlan, pickText, repDate, type Report } from '../../../../shared/reports';
import { hasVals, noPeople } from '../../../../shared/values';
import { HeadPick } from '../../../entities/doc-head';
import { hasOffices } from '../../../../core/reports/recResolve';
import { useStore } from '../../../shared/model';
import { Button, DateField, Dialog, Icon, Segmented, useToast } from '../../../shared/ui';
import { repsOf } from '../model/text';
import { usePick } from '../model/usePick';
import { useRunReport } from '../model/useRunReport';
import { PickList } from './PickList';
import { goingSay, whichStep } from '../../../../core/tableview/things/words';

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

// «Ποτέ»: he leaves now, and the form keeps it for the next times (one saved change, with its words in the Ιστορικό)
function useNever(r: Report): [never: number[], onNever: (id: number) => Promise<void>] {
  const { state, run } = useStore();
  const toast = useToast();
  const [never, setNever] = useState<number[]>(r.pick.never || []);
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
  return [never, onNever];
}

/** The dialog «Βγάλε: <form>»: the questions with their numbers (day, header, who is in), and what will happen. */
export function RunDialog({ r, print, hid: hid0, init, onClose, onDone }: RunDialogProps) {
  const { state, today, tomorrow } = useStore();
  const runReport = useRunReport();
  const [d, setD] = useState(init?.d || repDate(r, today));
  // «Άλλη μέρα…» was pressed: the date field shows, also while it still holds today or tomorrow
  const [other, setOther] = useState(false);
  const [n, setN] = useState(r.pick.n || 10);
  const [hid, setHid] = useState<string | undefined>(hid0);
  const [never, onNever] = useNever(r);
  const rr = useMemo(() => ({ ...r, pick: { ...r.pick, n, never } }), [r, n, never]);
  const p = usePick(rr, d, init?.ids);
  const out = async (pr: boolean) => {
    const ids = p.rows.map((x) => x.id);
    if (await runReport(state, rr, ids, d, pr, false, false, hid)) onDone();
  };
  const nobody = !p.rows.length && !hasVals(r) && !hasOffices(r);
  const day = other || (d !== today && d !== tomorrow) ? 'x' : d === today ? 't' : 'm';
  const questions: [title: string, body: ReactNode][] = [
    [
      'Για ποια μέρα;',
      <div key="day" className="rep-inline">
        <Segmented
          label="Για ποια μέρα"
          value={day}
          onChange={(v) => {
            setOther(v === 'x');
            if (v !== 'x') setD(v === 't' ? today : tomorrow);
          }}
          items={[
            { value: 't', label: 'Σήμερα ' + dm(today) },
            { value: 'm', label: 'Αύριο ' + dm(tomorrow) },
            { value: 'x', label: 'Άλλη μέρα…' },
          ]}
        />
        {day === 'x' && (
          <DateField
            className="ui-input rep-date"
            aria-label="Ημερομηνία"
            value={d}
            onChange={(e) => e.target.value && setD(e.target.value)}
          />
        )}
      </div>,
    ],
    ...(headPickShown(headPickOf(state.settings, 'reports', r.hdId))
      ? [
          [
            'Με ποια επικεφαλίδα;',
            <HeadPick key="head" form="reports" own={r.hdId} value={hid} onChange={setHid} hint={true} id="run-head" />,
          ] as [string, ReactNode],
        ]
      : []),
    ...(noPeople(r)
      ? []
      : [
          r.rec
            ? ([
                whichStep(r.rec.of) + ';',
                <p key="who" className="note">
                  {hasOffices(r) ? 'Οι γραμμές βγαίνουν από τα γραφεία.' : goingSay(r.rec.of, p.rows.length) + '.'}
                </p>,
              ] as [string, ReactNode])
            : r.ana
            ? ([
                'Τι γράφει ο πίνακας;',
                <p key="who" className="note">
                  Ο πίνακας γεμίζει από τις «Αναλύσεις»
                </p>,
              ] as [string, ReactNode])
            : ([
                'Ποιοι μπαίνουν;',
                <div key="who" className="runq__who">
                  {r.pick.mode !== 'all' && (
                    <div className="runq__n-row">
                      <label className="field__label" htmlFor="run-n">
                        Πόσοι
                      </label>
                      <input
                        id="run-n"
                        type="number"
                        min="1"
                        className="ui-input runq__count"
                        value={n}
                        onChange={(e) => setN(Math.max(1, +e.target.value || 1))}
                      />
                    </div>
                  )}
                  <PickList p={p} kind={r.kind} onNever={onNever} />
                </div>,
              ] as [string, ReactNode]),
        ]),
  ];
  return (
    <Dialog
      size="lg"
      title={'Βγάλε: ' + r.name}
      description={pickText(rr, state)}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button
            variant={print ? 'default' : 'outline'}
            disabled={nobody}
            why="Δεν μπαίνει κανείς με αυτές τις επιλογές"
            onClick={() => out(true)}
          >
            {Icon.print}Εκτύπωση
          </Button>
          {!print && (
            <Button disabled={nobody} why="Δεν μπαίνει κανείς με αυτές τις επιλογές" onClick={() => out(false)}>
              Αποθήκευση σε Excel
            </Button>
          )}
        </>
      }
    >
      <ol className="runq">
        {questions.map(([title, body], i) => (
          <li key={title} className="runq__q">
            <span className="runq__n" aria-hidden="true">
              {i + 1}
            </span>
            <div className="runq__body">
              <span className="runq__title">{title}</span>
              {body}
            </div>
          </li>
        ))}
      </ol>
      <p className="note">
        {p.random || p.manual ? 'Βγαίνουν ακριβώς αυτοί που βλέπεις. ' : ''}
        {outPlan(state, { ...rr, out: print ? 'print' : rr.out }, p.rows, d).text}
      </p>
    </Dialog>
  );
}

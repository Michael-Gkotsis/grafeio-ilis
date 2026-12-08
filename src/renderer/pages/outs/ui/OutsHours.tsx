// The hours of the day on the «Εξοδούχοι» screen, as one sentence with «Άλλαξε ώρες» (UX v2 step 3, plan 9).
// Purpose: `OutsHours` says «Έξοδος 17:00 · επιστροφή 22:00 · όσοι διανυκτερεύουν γυρίζουν Σάββατο 06:00 · αύριο έχει
//   εκπαίδευση» and opens the old form of the hours (`OutsDayBar`) under it on request.
// Does NOT: compute or save the hours (`dayTimes` and `OutsDayBar` do).
// Owner layer: renderer/pages/outs. Why: the form of 4 time fields was always open; the sentence says the same at a glance.
// Covering test: test/ux-outs-hours.test.ts, test/screens-main.test.ts.
import { useState } from 'react';
import { Button } from '../../../shared/ui';
import { useStore } from '../../../shared/model';
import { DOW_FULL, DOW_GEN, addDays, parseD, weekday } from '../../../../shared/dates';
import { dayTimes } from '../../../../shared/returns';
import type { ISODate } from '../../../../shared/dates';
import { OutsDayBar } from './OutsDayBar';

/** The sentence of the hours of day `date` (the ΔΝ return and the training belong to the next day). */
export function hoursText(state: Parameters<typeof dayTimes>[0], date: ISODate): string {
  const t = dayTimes(state, date);
  const nx = addDays(date, 1);
  const n = dayTimes(state, nx);
  return [
    'Έξοδος ' + t.out,
    'επιστροφή ' + t.backOut,
    'όσοι διανυκτερεύουν γυρίζουν ' + DOW_FULL[weekday(nx)] + ' ' + n.backDn,
    n.train ? 'αύριο έχει εκπαίδευση' : 'αύριο δεν έχει εκπαίδευση',
  ].join(' · ');
}

/** The card: «Ώρες της Παρασκευής», the sentence and the button that opens the form. */
export function OutsHours({ date }: { date: ISODate }) {
  const { state } = useStore();
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="outs-hours">
        <div className="outs-hours__txt">
          <b>Ώρες {DOW_GEN[parseD(date).getDay()]}</b>
          <span>{hoursText(state, date)}</span>
        </div>
        <Button variant="outline" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'Κλείσε τις ώρες' : 'Άλλαξε ώρες'}
        </Button>
      </div>
      {open && <OutsDayBar date={date} />}
    </>
  );
}

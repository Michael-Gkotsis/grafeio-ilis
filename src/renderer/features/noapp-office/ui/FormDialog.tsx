// «Φτιάξε το Excel…»: the dialog that makes the Excel form of an office with no app (L6.3).
//
// Purpose: `FormDialog` asks the first and the last day (the last 7 days up to today at the start), says how many days that is and
//   calls `orgFormMake`; main asks where to save the file and shows it in its folder.
// Does NOT: write the file or decide the days (main and core/org/xlForm.ts do).
// Owner layer: renderer/features/noapp-office. Why: the same rule of at most 62 days is checked here (the button stays closed with the
//   reason) and in main (the refusal is only a guard).
// Covering test: test/levels-noapp-ui.test.ts.
import { useState } from 'react';
import { formDefaultRange } from '../../../../core/org';
import type { ISODate } from '../../../../core/lib/dates';
import { useBelowWords, useOrg, useStore } from '../../../shared/model';
import { Button, DateField, Dialog, Segmented, useToast } from '../../../shared/ui';
import { FORM_WHAT, formHelp, type FormWhat, madeText, rangeLine, rangeProblem } from '../model/view';

/** The dialog for the office `name` (`id`); `list` = the choice kept for it (L6.6); «Φτιάξε» saves the form. */
export function FormDialog({
  id,
  name,
  list,
  onClose,
}: {
  id: string;
  name: string;
  list?: boolean;
  onClose: () => void;
}) {
  const { today } = useStore();
  const start = formDefaultRange(today);
  const [from, setFrom] = useState<ISODate>(start.from);
  const [until, setUntil] = useState<ISODate>(start.until);
  const [what, setWhat] = useState<FormWhat>(list ? 'list' : 'num');
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const { org } = useOrg();
  const below = useBelowWords(org?.children.filter((c) => c.id === id) ?? []).acc;
  const why = rangeProblem(from, until);
  const make = async () => {
    setBusy(true);
    try {
      const r = await window.api.orgFormMake(id, from, until, what === 'list');
      if (!r) return;
      if (!r.ok) return toast({ tone: 'bad', text: r.error });
      toast({ tone: 'ok', text: madeText(r.file) });
      onClose();
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog
      title={'Έντυπο Excel για «' + name + '»'}
      description="Διάλεξε τις μέρες που θα γράψει το γραφείο. Μετά στείλε του το αρχείο και πάρε το πίσω γεμάτο."
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button disabled={busy || !!why} why={why ?? undefined} onClick={make}>
            Φτιάξε
          </Button>
        </>
      }
    >
      <div className="field-row">
        <label className="field__label" htmlFor="na-from">
          Από
        </label>
        <DateField id="na-from" value={from} onChange={(e) => setFrom(e.target.value as ISODate)} />
        <label className="field__label" htmlFor="na-until">
          Έως
        </label>
        <DateField id="na-until" value={until} onChange={(e) => setUntil(e.target.value as ISODate)} />
      </div>
      <span className="field__help">{why ?? rangeLine(from, until)}</span>
      <div className="field-row">
        <span className="field__label">Τι γράφει το Excel</span>
        <Segmented<FormWhat>
          value={what}
          onChange={setWhat}
          items={FORM_WHAT.map((w) => ({ value: w.value, label: w.label }))}
          label="Τι γράφει το Excel"
        />
      </div>
      <span className="field__help">{formHelp(what, below)}</span>
    </Dialog>
  );
}

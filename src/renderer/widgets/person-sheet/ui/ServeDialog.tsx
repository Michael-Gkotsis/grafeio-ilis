// «Άλλαξε» of the block «Θητεία και απόλυση»: the enlistment day, the months of service and a discharge day typed by hand (G2 part 5).
// Purpose: `ServeDialog`; «Αποθήκευση» runs ONE `updatePerson` (one undo).
// Does NOT: count the day (core/leaves/discharge.ts) or move the man out of the strength (that is «Απόλυση ΕΣΣΟ…»).
// Owner layer: renderer/widgets/person-sheet. Covering test: test/leave-discharge-ui.test.ts.
import { useState, type ChangeEvent } from 'react';
import { dmy } from '../../../../core/lib/dates';
import { dischargeDay } from '../../../../core/leaves/discharge';
import type { Person } from '../../../../shared/domain';
import { useStore } from '../../../shared/model';
import { Button, DateField, Dialog, Segmented, type ValueEvent } from '../../../shared/ui';
import { serveDraft, servePerson, type ServeDraft } from '../model/dischargeBlock';

const MONTHS = [
  { value: '8', label: '8' },
  { value: '9', label: '9' },
  { value: '12', label: '12' },
];

/** The window. */
export function ServeDialog({ p, onClose }: { p: Person; onClose: () => void }) {
  const { state, run } = useStore();
  const [d, setD] = useState<ServeDraft>(() => serveDraft(p));
  const res = servePerson(p, d);
  // what the app computes WITHOUT the hand day, so the clerk sees what he replaces
  const calc = res.ok ? dischargeDay(state, { ...res.person, dischargeFix: undefined }) : null;
  const save = async () => {
    if (res.ok && (await run({ t: 'updatePerson', person: res.person }, false))) onClose();
  };
  return (
    <Dialog
      title={'Θητεία και απόλυση: ' + p.last}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button disabled={!res.ok} why={res.ok ? undefined : res.error} onClick={save}>
            Αποθήκευση
          </Button>
        </>
      }
    >
      <div className="stack">
        <div className="field">
          <label className="field__label" htmlFor="sv-enlist">
            Κατάταξη (άδειο = η πρώτη μέρα της ΕΣΣΟ του)
          </label>
          <DateField
            id="sv-enlist"
            className="ui-input"
            value={d.enlist}
            onChange={(ev: ValueEvent) => setD({ ...d, enlist: ev.target.value })}
          />
        </div>
        <div className="field">
          <span className="field__label">Θητεία (μήνες)</span>
          <Segmented
            value={String(d.serve)}
            onChange={(v) => setD({ ...d, serve: Number(v) as ServeDraft['serve'] })}
            items={MONTHS}
          />
        </div>
        <div className="field">
          <label className="field__label" htmlFor="sv-hand">
            Γράψε άλλη μέρα απόλυσης{calc ? ' (η εφαρμογή βρίσκει ' + dmy(calc.on) + ')' : ''}
          </label>
          <DateField
            id="sv-hand"
            className="ui-input"
            value={d.hand}
            onChange={(ev: ValueEvent) => setD({ ...d, hand: ev.target.value })}
          />
        </div>
        {d.hand && (
          <div className="field">
            <label className="field__label" htmlFor="sv-why">
              Γιατί
            </label>
            <input
              id="sv-why"
              className="ui-input"
              value={d.why}
              onChange={(e: ChangeEvent<HTMLInputElement>) => setD({ ...d, why: e.target.value })}
            />
            <Button size="sm" variant="ghost" onClick={() => setD({ ...d, hand: '', why: '' })}>
              Σβήσε τη μέρα με το χέρι
            </Button>
          </div>
        )}
      </div>
    </Dialog>
  );
}

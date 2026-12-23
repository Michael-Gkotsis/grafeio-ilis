// «Άλλαξε» of the block «Θητεία και απόλυση»: the enlistment day, the months of service and a discharge day typed by hand (G2 part 5).
// Purpose: `ServeDialog`; «Αποθήκευση» runs ONE `updatePerson` (one undo).
// Does NOT: count the day (core/leaves/discharge.ts) or move the man out of the strength (that is «Απόλυση ΕΣΣΟ…»).
// Owner layer: renderer/widgets/person-sheet. Covering test: test/leave-discharge-ui.test.ts.
import { useState, type ChangeEvent } from 'react';
import { dmy } from '../../../../core/lib/dates';
import { dischargeDay } from '../../../../core/leaves/discharge';
import { leaveSetOf } from '../../../../core/leaves/sets';
import type { Person } from '../../../../shared/domain';
import { ServeSelect } from '../../../entities/person';
import { useStore } from '../../../shared/model';
import { Button, DateField, Dialog, type ValueEvent } from '../../../shared/ui';
import { serveDraft, servePerson, type ServeDraft } from '../model/dischargeBlock';

/** The words of the first box: an ΟΒΑ counts his leave from the day of his ανακατάταξη. */
const ENLIST_LABEL = {
  con: 'Κατάταξη (άδειο = η πρώτη μέρα της ΕΣΣΟ του)',
  pro: 'Κατάταξη ως ΕΠΟΠ',
  oba: 'Ανακατάταξη',
};

/** The window. */
export function ServeDialog({ p, onClose }: { p: Person; onClose: () => void }) {
  const { state, run } = useStore();
  const [d, setD] = useState<ServeDraft>(() => serveDraft(p));
  const set = leaveSetOf(p, state.settings.lists);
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
            {ENLIST_LABEL[set]}
          </label>
          <DateField
            id="sv-enlist"
            className="ui-input"
            value={d.enlist}
            onChange={(ev: ValueEvent) => setD({ ...d, enlist: ev.target.value })}
          />
        </div>
        {set === 'con' && (
          <div className="field">
            <label className="field__label" htmlFor="sv-serve">
              Θητεία
            </label>
            <ServeSelect id="sv-serve" value={d.serve} onChange={(serve) => setD({ ...d, serve })} />
          </div>
        )}
        <div className="field">
          <label className="field__label" htmlFor="sv-hand">
            Γράψε {set === 'con' ? 'άλλη ' : ''}μέρα απόλυσης{calc ? ' (η εφαρμογή βρίσκει ' + dmy(calc.on) + ')' : ''}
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

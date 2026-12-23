// «Ρυθμίσεις › Έξοδοι και ΗΚΑΙ › Αυτόματοι εξοδούχοι» card: the switch Όχι / Ναι and the first day.
// Purpose: `AutoOutCard`, shown only in unit mode (Michael 4/12, main #569). «Ναι» starts from today; the date can change.
// Does NOT: calculate the exit holders (core/outs/autoOut.ts) or delete the «Μένει» marks when it goes back to «Όχι».
// Owner layer: renderer/pages/settings. Why: ported from main's «Μονάδα και έντυπα» (the rewrite keeps the exit
//   settings together in «Έξοδοι και ΗΚΑΙ», per the plan of 4/12).
// Covering test: test/auto-out-ui.test.ts.
import { dmy } from '../../../../../core/lib/dates';
import { isUnit } from '../../../../../core/model/mode';
import { useStore } from '../../../../shared/model';
import { fnShown } from '../../../../shared/lib/functions';
import { Card, DateField, Segmented, useToast } from '../../../../shared/ui';

/** The card, or nothing outside unit mode. Every change applies at once with one undo. */
export function AutoOutCard() {
  const { state, run, today } = useStore();
  const toast = useToast();
  if (!isUnit(state.settings) || !fnShown(state.settings, 'outs')) return null;
  const autoFrom = state.settings.autoOut?.from;
  const setAutoOut = async (v: string, from?: string) => {
    if (v === 'on' ? from === undefined && !!autoFrom : !autoFrom) return;
    const on = v === 'on';
    const d = from || autoFrom || today;
    const text = on ? 'αυτόματοι εξοδούχοι από ' + dmy(d) : 'χωρίς αυτόματους εξοδούχους';
    const ok = await run({ t: 'setSettings', settings: { autoOut: on ? { from: d } : undefined }, text }, false);
    if (ok) toast({ text: on ? 'Αυτόματοι εξοδούχοι από ' + dmy(d) : 'Οι εξοδούχοι μπαίνουν πάλι μόνο με το χέρι' });
  };
  return (
    <Card title="Αυτόματοι εξοδούχοι">
      <div className="field" id="st-autoout">
        <span className="field__label">Όσοι δεν έχουν υπηρεσία είναι εξοδούχοι (μόνο μονάδα)</span>
        <div className="field-row" style={{ alignItems: 'center' }}>
          <Segmented
            value={autoFrom ? 'on' : 'off'}
            onChange={setAutoOut}
            items={[
              { value: 'off', label: 'Όχι' },
              { value: 'on', label: 'Ναι' },
            ]}
          />
          {autoFrom && (
            <>
              <span>από</span>
              <span style={{ width: '170px' }}>
                <DateField
                  id="st-autoout-from"
                  aria-label="Αυτόματοι εξοδούχοι από"
                  value={autoFrom}
                  onChange={(e) => {
                    const d = e.target.value;
                    if (d && d !== autoFrom) setAutoOut('on', d);
                  }}
                />
              </span>
            </>
          )}
        </div>
        <span className="field__help">
          Όταν συμπληρωθούν οι υπηρεσίες μιας μέρας, όσοι δεν έχουν υπηρεσία ή κατάσταση που τους κρατά μέσα (άδεια,
          νοσοκομείο, ΣΤΕΠ, ΕΥ, ποινή...) γίνονται εξοδούχοι μόνοι τους: στο Ημερολόγιο μήνα, στους Εξοδούχους, στη
          Δύναμη και στα Excel τους. Όποιον θέλεις τον αλλάζεις σε «Μένει» ή «ΔΝ». Ισχύει από την ημερομηνία που
          γράφεις· οι παλιότερες μέρες δεν αλλάζουν.
        </span>
      </div>
    </Card>
  );
}

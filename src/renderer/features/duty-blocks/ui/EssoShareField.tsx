// The switch «Μοιράζεται με την ΕΣΣΟ» of the service form (PD.2a, mockup A26).
//
// Purpose: `EssoShareField` shows one `Switch` in «Βασικά», only while a guest ΕΣΣΟ counts and only for soldiers.
// Does NOT: save (the dialogs run `editBlock` / `addBlock` with `essoShare`) or judge who may take the service
//   (core/duty/whoDoes.ts `capBlock`).
// Owner layer: renderer/features/duty-blocks. Why: BlockForm.tsx is near its size limit.
// Covering test: test/pd2a-card.test.ts.
import { guestsOn } from '../../../../core/esso/guests';
import { Switch } from '../../../shared/ui';
import { useStore } from '../../../shared/model';
import { tipProps } from '../../../shared/lib/fieldTips';
import type { BlockFormState } from '../model/useBlockForm';

/** «Μοιράζεται με την ΕΣΣΟ»: nothing is drawn with the guests off, so a unit that does not use them sees the old form. */
export function EssoShareField({ form }: { form: BlockFormState }) {
  const { state } = useStore();
  const { f, set } = form;
  if (!guestsOn(state.settings) || f.who === 'cadre') return null;
  return (
    <div className="field" style={{ marginBottom: '12px' }}>
      <span className="field__label" {...tipProps('block.essoShare')}>
        Μοιράζεται με την ΕΣΣΟ
      </span>
      <Switch checked={f.essoShare} onChange={(essoShare) => set({ essoShare })} label="Μοιράζεται με την ΕΣΣΟ">
        {f.essoShare ? 'Ναι: οργανική και ΕΣΣΟ, με μία σειρά δικαιοσύνης' : 'Όχι: μόνο οργανική'}
      </Switch>
    </div>
  );
}

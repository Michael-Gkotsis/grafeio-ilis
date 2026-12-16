// Step 4 «Πίσω σελίδα» of the «Οδηγός ΗΚΑΙ»: which parts the back page has, the vehicles and the «Προβλέπονται».
//
// Purpose: `StepBack` (mockup A14) shows the same list of parts as «Στήσιμο › Πίσω σελίδα» (`BackTab`, compact: the panel under the list)
//   and the numbers of «Προβλέπονται» (a column of the front page, so it has its own row under the list); the same switches and saves.
// Does NOT: hold state or save (the list and the panels do).
// Owner layer: renderer/pages/hkai. Why: PB.2a; PC.6c replaced the old card «Ενότητες της ΗΚΑΙ» with the list.
// Covering test: test/pb2-hk-wizard-ui.test.ts.
import { hkOn } from '../../../../../shared/domain';
import { useStore } from '../../../../shared/model';
import { Switch } from '../../../../shared/ui';
import { useHkaiSections } from '../../model/useHkaiSections';
import { BackTab } from '../setup/BackTab';
import { ProvPanel } from '../setup/ProvPanel';

/** The step. */
export function StepBack() {
  const { state } = useStore();
  const sec = useHkaiSections();
  return (
    <div className="hkwiz__step">
      <BackTab compact />
      <Switch checked={hkOn(state.settings, 'prov')} onChange={(on) => sec.toggle('prov', on)} label="Προβλέπονται από τη σύνθεση">
        Προβλέπονται από τη σύνθεση (αριθμός ανά βαθμό)
      </Switch>
      {hkOn(state.settings, 'prov') && <ProvPanel sec={sec} />}
    </div>
  );
}

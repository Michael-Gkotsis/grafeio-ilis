// The line «Τα οχήματα δεν μπαίνουν στην ΗΚΑΙ» with its switch, for the screens Οχήματα and ΗΚΑΙ.
// Purpose: `HkVehSwitch`: shown only while the register has vehicles and the section «Κατάσταση οχημάτων» of the ΗΚΑΙ is
//   off; the switch is the same setting as in «ΗΚΑΙ › Στήσιμο › Πίσω σελίδα» (Ενότητες) (one `setSettings`, one undo).
// Does NOT: show anything when the section is on or there is no vehicle; does not change the paper by itself.
// Owner layer: renderer/features/hk-veh-switch. Why: P-051 / P-065, the switch was only in a folded card of the ΗΚΑΙ.
// Covering test: test/pr223-hkai-screens.test.ts.
import { hkToggle } from '../../../../shared/domain';
import { HK } from '../../../../shared/unit';
import { useStore } from '../../../shared/model';
import { NextStep, Switch, useToast } from '../../../shared/ui';
import { vehSwitchShown } from '../model/vehSwitch';

/** The banner with the switch; nothing when it does not apply. */
export function HkVehSwitch() {
  const { state, run } = useStore();
  const toast = useToast();
  if (!vehSwitchShown(state)) return null;
  const turnOn = async (on: boolean) => {
    if (!on) return;
    const text = HK() + ', άνοιξε: κατάσταση οχημάτων';
    if (
      await run({ t: 'setSettings', settings: { hkai: hkToggle(state.settings.hkai || {}, 'veh', true) }, text }, false)
    )
      toast({ text: 'Τα οχήματα μπαίνουν στην ' + HK() });
  };
  return (
    <NextStep tone="info" title={'Τα οχήματα δεν μπαίνουν στην ' + HK()}>
      <Switch checked={false} onChange={turnOn} label={'Τα οχήματα μπαίνουν στην ' + HK()}>
        Βάλ’ τα στην {HK()} (ενότητα «Κατάσταση οχημάτων»)
      </Switch>
    </NextStep>
  );
}

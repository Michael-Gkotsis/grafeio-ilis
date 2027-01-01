// The line «Τα οχήματα δεν μπαίνουν στην ΗΚΑΙ» with its switch, for the screens Οχήματα and ΗΚΑΙ.
// Purpose: `useHkVeh` (is the section on, and the change) and `HkVehSwitch`: shown only while the register has vehicles and the section «Κατάσταση οχημάτων» of the ΗΚΑΙ is
//   off; the switch is the same setting as in «ΗΚΑΙ › Στήσιμο › Πίσω σελίδα» (Ενότητες) (one `setSettings`, one undo).
//   With `line` it is ONE short line (the screen «Οχήματα», which also has the switch in its menu).
// Does NOT: show anything when the section is on or there is no vehicle; does not change the paper by itself.
// Owner layer: renderer/features/hk-veh-switch. Why: P-051 / P-065, the switch was only in a folded card of the ΗΚΑΙ.
// Covering test: test/pr223-hkai-screens.test.ts.
import { hkOn, hkToggle } from '../../../../shared/domain';
import { HK } from '../../../../shared/unit';
import { useStore } from '../../../shared/model';
import { NextStep, Switch, useToast } from '../../../shared/ui';
import { fnShown } from '../../../shared/lib/functions';
import { vehSwitchShown } from '../model/vehSwitch';

/** The section «Κατάσταση οχημάτων» of the ΗΚΑΙ: may the screen speak about it, is it on, and the change. */
export function useHkVeh() {
  const { state, run } = useStore();
  const toast = useToast();
  const set = async (on: boolean) => {
    const text = HK() + (on ? ', άνοιξε' : ', κλείσε') + ': κατάσταση οχημάτων';
    const settings = { hkai: hkToggle(state.settings.hkai || {}, 'veh', on) };
    if (await run({ t: 'setSettings', settings, text }, false))
      toast({ text: 'Τα οχήματα ' + (on ? '' : 'δεν ') + 'μπαίνουν στην ' + HK() });
  };
  return { shown: fnShown(state.settings, 'hkai'), on: hkOn(state.settings, 'veh'), set };
}

/** The banner (or with `line` one short line) with the switch; nothing when it does not apply. */
export function HkVehSwitch({ line }: { line?: boolean }) {
  const { state } = useStore();
  const { set } = useHkVeh();
  if (!vehSwitchShown(state)) return null;
  const turnOn = (on: boolean) => {
    if (on) set(true);
  };
  if (line)
    return (
      <div className="hkveh">
        <span>{'Τα οχήματα δεν μπαίνουν στην ' + HK()}</span>
        <Switch checked={false} onChange={turnOn} label={'Τα οχήματα μπαίνουν στην ' + HK()}>
          Βάλ’ τα
        </Switch>
      </div>
    );
  return (
    <NextStep tone="info" title={'Τα οχήματα δεν μπαίνουν στην ' + HK()}>
      <Switch checked={false} onChange={turnOn} label={'Τα οχήματα μπαίνουν στην ' + HK()}>
        Βάλ’ τα στην {HK()} (ενότητα «Κατάσταση οχημάτων»)
      </Switch>
    </NextStep>
  );
}

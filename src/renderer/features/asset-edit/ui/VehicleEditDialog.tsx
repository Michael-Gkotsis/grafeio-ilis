// The dialog «Νέο όχημα» / «Αλλαγή» of a vehicle.
// Purpose: `VehicleEditDialog` edits the data of one vehicle (category, type, plate, kilometres, maintenance, extra
//   fields) and saves it with `saveAsset`.
//   Empty «Επόμενη» fields are filled from the last maintenance as a proposal (`withNext`), saved only with the form.
// Does NOT: change the holder, the driver or the state (the buttons of the card do) or delete the vehicle.
// Owner layer: renderer/features/asset-edit. Why: ported from main (screens/vehicles.ts VehicleEditDialog, #348, redesign #383).
// Covering test: test/screens-assets.test.ts, test/vehicles.test.ts.
import { useState } from 'react';
import type { AssetRow } from '../../../../core/assets/assets';
import { vehName } from '../../../../core/assets/vehicles';
import type { AssetCfg } from '../../../../core/model/assets';
import { missingOf } from '../../../shared/lib/missingOf';
import { useStore } from '../../../shared/model';
import { Button, Dialog } from '../../../shared/ui';
import { useAssetDo } from '../model/useAssetDo';
import { formOf, NO_AUTO, vehicleOf, withNext, type VehicleForm } from '../model/vehicleEditForm';
import { VehicleFields } from './VehicleFields';

/** Props of `VehicleEditDialog`. */
export interface VehicleEditDialogProps {
  row?: AssetRow;
  cfg: AssetCfg;
  defCat: string;
  onClose: () => void;
  onSaved: (key: string) => void;
}

/** The fields that change what the next maintenance is. */
const NEXT_FROM: (keyof VehicleForm)[] = ['cat', 'every', 'last', 'lastKm'];

/** The dialog. `row` empty = a new vehicle. */
export function VehicleEditDialog({ row, cfg, defCat, onClose, onSaved }: VehicleEditDialogProps) {
  const { today } = useStore();
  const doIt = useAssetDo();
  const isNew = !row;
  const vcats = cfg.cats.filter((c) => c.kind === 'vehicle');
  const first = (vcats.find((c) => c.id === defCat) || vcats[0])?.id || '';
  const catOf = (id: string) => vcats.find((c) => c.id === id);
  const proposed = () => {
    const start = formOf(row?.a, first);
    return withNext(start, catOf(start.cat), NO_AUTO);
  };
  const [{ f }, setState] = useState(proposed);
  const [newT, setNewT] = useState(false);
  const [accTouched, setAccTouched] = useState(false);
  const dirty = JSON.stringify(f) !== JSON.stringify(proposed().f) || newT;
  const set = <K extends keyof VehicleForm>(k: K, v: VehicleForm[K]) =>
    setState((x) => {
      const next = { ...x.f, [k]: v };
      return NEXT_FROM.includes(k) ? withNext(next, catOf(next.cat), x.auto) : { f: next, auto: x.auto };
    });
  const save = async () => {
    const msg = (isNew ? 'Νέο όχημα: ' : 'Αλλαγή: ') + [f.type, f.plate].filter(Boolean).join(' ');
    const asset = vehicleOf(f, row, today, accTouched);
    const ok = await doIt(
      { t: 'saveAsset', asset, date: today, addType: newT && !!f.type.trim() },
      msg,
      undefined,
      onClose,
    );
    if (ok && row) onSaved(row.key);
  };
  return (
    <Dialog
      title={isNew ? 'Νέο όχημα' : 'Άλλαξε · ' + vehName(row.a)}
      onClose={onClose}
      size="lg"
      dirty={dirty}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button
            disabled={!f.plate.trim() || !f.cat}
            why={missingOf([
              ['Πινακίδα', f.plate.trim()],
              ['Κατηγορία', f.cat],
            ])}
            onClick={save}
          >
            Αποθήκευση
          </Button>
        </>
      }
    >
      <VehicleFields f={f} cfg={cfg} set={set} newT={newT} setNewT={setNewT} touchAccs={() => setAccTouched(true)} />
    </Dialog>
  );
}

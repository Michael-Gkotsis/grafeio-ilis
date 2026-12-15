// The open dialog of the «Οχήματα» screen.
// Purpose: `VehicleDialogs` picks the dialog of features/asset-edit that the model says is open.
// Does NOT: hold state or write anything.
// Owner layer: renderer/pages/vehicles. Why: keeps VehiclesScreen under the size limit of a screen component.
// Covering test: test/screens-assets.test.ts.
import {
  AssignDialog,
  DriverDialog,
  FuelDialog,
  KmDialog,
  VehicleEditDialog,
  VehicleMaintDialog,
  VehicleStateDialog,
} from '../../../features/asset-edit';
import type { VehiclesModel } from '../model/useVehicles';

/** The open dialog, if any. */
export function VehicleDialogs({ m }: { m: VehiclesModel }) {
  const { dlg, setDlg, cfg, tv, setSel } = m;
  const close = () => setDlg(null);
  if (!dlg) return null;
  if (dlg.t === 'edit')
    return <VehicleEditDialog row={dlg.row} cfg={cfg} defCat={tv.kind || ''} onClose={close} onSaved={setSel} />;
  if (!dlg.row) return null;
  if (dlg.t === 'fuel') return <FuelDialog row={dlg.row} onClose={close} />;
  if (dlg.t === 'km') return <KmDialog row={dlg.row} onClose={close} />;
  if (dlg.t === 'maint') return <VehicleMaintDialog row={dlg.row} onClose={close} />;
  if (dlg.t === 'driver') return <DriverDialog row={dlg.row} onClose={close} />;
  if (dlg.t === 'assign') return <AssignDialog row={dlg.row} onClose={close} />;
  return <VehicleStateDialog row={dlg.row} mode={dlg.t} onClose={close} />;
}

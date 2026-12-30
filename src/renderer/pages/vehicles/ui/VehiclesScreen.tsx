// Screen «Οχήματα»: the vehicles of the unit, one card each.
// Purpose: `VehiclesScreen`, route `vehicles`; the head with the strip of counts, the tools, the kinds at the left, the vehicles of
//   the kind at the right and the card of the selected vehicle as a side panel (PR 2.34, Michael Q13 = A).
// Does NOT: hold state (model/useVehicles.tsx), hold the rules (core/assets/vehicles.ts), write the Excel (main) or block
//   the user: every change is one command with one undo.
// Owner layer: renderer/pages/vehicles. Why: ported from main (screens/vehicles.ts, #348, Michael 17/11, phase 5; same look as
//   «Οπλισμός» since #383, Michael 24/11). Same register as the weapons (kind `vehicle`); the «Κατάσταση οχημάτων» section
//   of the ΗΚΑΙ can read it.
// Covering test: test/oximata-redesign.test.ts, test/screens-assets.test.ts, test/vehicles.test.ts.
import { HkVehSwitch } from '../../../features/hk-veh-switch';
import { useScope } from '../../../shared/model';
import { Button } from '../../../shared/ui';
import { useVehicles } from '../model/useVehicles';
import { VehicleDialogs } from './VehicleDialogs';
import { VehicleKpis, VehicleTop } from './VehicleHead';
import { VehicleRegister } from './VehicleRegister';
import { VehicleTools } from './VehicleTools';
import { VehiclesOfficeRow } from './VehiclesOfficeRow';
import { VehiclesTotal } from './VehiclesTotal';

/** The «Οχήματα» page: of a total or an office below it is counts only. */
export function VehiclesScreen() {
  const { office, all } = useScope();
  return office || all ? <VehiclesTotal /> : <OwnVehicles />;
}

function OwnVehicles() {
  const m = useVehicles();
  return (
    <div className="op" data-vehicles="">
      <VehicleTop m={m} />
      <VehiclesOfficeRow />
      <VehicleKpis m={m} />
      <HkVehSwitch />
      {m.vcats.length === 0 ? (
        <div className="ui-card empty">
          Δεν υπάρχει κατηγορία οχημάτων στο μητρώο.{' '}
          <Button onClick={m.addCats}>Πρόσθεσε Τροχοφόρα, Ερπυστριοφόρα, Πολιτικού τύπου</Button>
        </div>
      ) : (
        <>
          <VehicleTools m={m} />
          <VehicleRegister m={m} />
        </>
      )}
      <VehicleDialogs m={m} />
    </div>
  );
}

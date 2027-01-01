// Screen «Οχήματα»: the vehicles of the unit.
// Purpose: `VehiclesScreen`, route `vehicles`: one head line with the counts, one tools line, the list with a band for each
//   kind and the card of the chosen vehicle at its right.
// Does NOT: hold state (model/useVehicles.tsx), hold the rules (core/assets/vehicles.ts), write the Excel (main) or block
//   the user: every change is one command with one undo.
// Owner layer: renderer/pages/vehicles. Why: ported from main (screens/vehicles.ts, #348, Michael 17/11, phase 5), new
//   look (Michael 1/1/2027). Same register as the weapons (kind `vehicle`); the «Κατάσταση οχημάτων» section of the ΗΚΑΙ
//   can read it. Only the list scrolls, not the page.
// Covering test: test/oximata-redesign.test.ts, test/screens-assets.test.ts, test/vehicles.test.ts.
import type { CSSProperties } from 'react';
import { HkVehSwitch } from '../../../features/hk-veh-switch';
import { cx } from '../../../shared/lib/cx';
import { useScope } from '../../../shared/model';
import { Button } from '../../../shared/ui';
import { useListHeight } from '../model/useListHeight';
import { useVehicles, type VehiclesModel } from '../model/useVehicles';
import { VehicleCard } from './VehicleCard';
import { VehicleDialogs } from './VehicleDialogs';
import { VehicleHead } from './VehicleHead';
import { VehicleList } from './VehicleList';
import { VehicleTools } from './VehicleTools';
import { VehiclesOfficeRow } from './VehiclesOfficeRow';
import { VehiclesTotal } from './VehiclesTotal';

/** The «Οχήματα» page: of a total or an office below it is counts only. */
export function VehiclesScreen() {
  const { office, all } = useScope();
  return office || all ? <VehiclesTotal /> : <OwnVehicles />;
}

/** The list and, when a vehicle is chosen, its card. */
function Body({ m }: { m: VehiclesModel }) {
  const { cur } = m;
  const box = useListHeight();
  return (
    <div className="veh__body" ref={box.ref} style={{ '--veh-h': box.height + 'px' } as CSSProperties}>
      <VehicleList m={m} />
      {cur && (
        <VehicleCard
          key={cur.key}
          row={cur}
          cfg={m.cfg}
          today={m.today}
          onDlg={(t) => m.setDlg({ t, row: cur })}
          onGone={() => m.setSel(null)}
          onClose={() => m.setSel(null)}
        />
      )}
    </div>
  );
}

function OwnVehicles() {
  const m = useVehicles();
  return (
    <div className={cx('veh', m.cur && 'veh--card')} data-vehicles="">
      <VehicleHead m={m} />
      <VehiclesOfficeRow />
      <HkVehSwitch line />
      {m.vcats.length === 0 ? (
        <div className="ui-card empty">
          Δεν υπάρχει κατηγορία οχημάτων στο μητρώο.{' '}
          <Button onClick={m.addCats}>Πρόσθεσε Τροχοφόρα, Ερπυστριοφόρα, Πολιτικού τύπου</Button>
        </div>
      ) : (
        <>
          <VehicleTools m={m} />
          <Body m={m} />
        </>
      )}
      <VehicleDialogs m={m} />
    </div>
  );
}

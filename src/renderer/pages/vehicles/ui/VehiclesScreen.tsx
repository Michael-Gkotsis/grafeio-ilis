// Screen «Οχήματα»: the vehicles of the unit, one card each.
// Purpose: `VehiclesScreen`, route `vehicles`; the head with the strip of counts, the tools, the table on the left and the
//   card of the selected vehicle (420 px) on the right.
// Does NOT: hold state (model/useVehicles.tsx), hold the rules (core/assets/vehicles.ts), write the Excel (main) or block
//   the user: every change is one command with one undo.
// Owner layer: renderer/pages/vehicles. Why: ported from main (screens/vehicles.ts, #348, Michael 17/11, phase 5; same look as
//   «Οπλισμός» since #383, Michael 24/11). Same register as the weapons (kind `vehicle`); the «Κατάσταση οχημάτων» section
//   of the ΗΚΑΙ can read it.
// Covering test: test/oximata-redesign.test.ts, test/screens-assets.test.ts, test/vehicles.test.ts.
import { cx } from '../../../shared/lib/cx';
import { HkVehSwitch } from '../../../features/hk-veh-switch';
import { Button } from '../../../shared/ui';
import { useVehicles } from '../model/useVehicles';
import { VehicleCard } from './VehicleCard';
import { VehicleDialogs } from './VehicleDialogs';
import { VehicleKpis, VehicleTop } from './VehicleHead';
import { VehicleTable } from './VehicleTable';
import { VehicleTools } from './VehicleTools';

/** The «Οχήματα» page. */
export function VehiclesScreen() {
  const m = useVehicles();
  const { cur, cfg, today } = m;
  return (
    <div className="op" data-vehicles="">
      <VehicleTop m={m} />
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
          <div className={cx('op__grid', !cur && 'op__grid--solo')}>
            <div className="op__main">
              <VehicleTable m={m} />
            </div>
            {cur && (
              <VehicleCard
                key={cur.key}
                row={cur}
                cfg={cfg}
                today={today}
                tab={m.ptab}
                setTab={m.setPtab}
                at={m.curIn}
                n={m.rows.length}
                onDlg={(t) => m.setDlg({ t, row: cur })}
                onGone={() => m.setSel(null)}
                onClose={() => m.setSel(null)}
              />
            )}
          </div>
        </>
      )}
      <VehicleDialogs m={m} />
    </div>
  );
}

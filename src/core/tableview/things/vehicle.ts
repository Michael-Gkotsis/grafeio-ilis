// The records of «Όχημα»: one vehicle of the register.
//
// Purpose: `VEHICLE` = columns and records.
// Does NOT: count fuel, maintenance history or show the name of the driver.
// Owner layer: core/tableview/things (pure).
// Why: the vehicles and the maintenance rule are those of «Οχήματα».
// Covering test: test/tableview-things.test.ts.
import { assetCfgOf, registry, type AssetRow } from '../../assets/assets';
import { vehMaint } from '../../assets/vehicles';
import { PAGE } from '../columnsMeta';
import { dateCol, numCol, source, textCol, type Words } from './make';
import type { ThingCol, ThingCtx, ThingRec } from './types';

interface VehicleRec extends ThingRec {
  r: AssetRow;
  left: number | null;
  /** Kilometres between the first and the last reading of the period; null with fewer than two. */
  dist: number | null;
}

const STATE: Record<string, string> = {
  ok: 'Διαθέσιμο',
  repair: 'Προς επισκευή',
  immobile: 'Ακινησία',
  writeoff: 'Προς διαγραφή',
};

const w = (id: string, name: string, means: string, how: string, not?: string): Words => ({
  id: 'veh.' + id,
  name,
  section: 'Όχημα',
  means,
  how,
  ...(not ? { not } : {}),
  page: PAGE.vehicles,
});

function items({ s, from, to, ref }: ThingCtx): VehicleRec[] {
  const warn = assetCfgOf(s.settings).warnDays;
  const readings = new Map<string, number[]>();
  for (const e of s.assetLog || []) {
    if ((e.what !== 'km' && e.what !== 'fuel') || e.km == null || e.date < from || e.date > to) continue;
    const l = readings.get(e.aid);
    if (l) l.push(e.km);
    else readings.set(e.aid, [e.km]);
  }
  return registry(s)
    .filter((r) => r.cat?.kind === 'vehicle' && !r.a.gone)
    .map((r): VehicleRec => {
      const km = readings.get(r.a.id) || [];
      return {
        key: r.key,
        label: r.a.plate || r.a.no || '—',
        r,
        left: vehMaint(r.a, r.cat, ref, warn).days,
        dist: km.length > 1 ? Math.max(...km) - Math.min(...km) : null,
      };
    });
}

const cols = (): ThingCol<VehicleRec>[] => [
  textCol(
    'vehicle',
    w('cat', 'Είδος', 'Το είδος του οχήματος', 'Η κατηγορία του στο μητρώο'),
    (r) => r.r.cat?.name || null,
    true,
  ),
  textCol('vehicle', w('type', 'Τύπος', 'Ο τύπος του οχήματος', 'Από το μητρώο'), (r) => r.r.a.type || null, true),
  textCol(
    'vehicle',
    w('state', 'Κατάσταση', 'Η κατάσταση του οχήματος', 'Από το μητρώο'),
    (r) => STATE[r.r.a.state] || null,
    true,
  ),
  dateCol(
    'vehicle',
    w('next', 'Επόμενη συντήρηση', 'Πότε λήγει η συντήρηση', 'Από το μητρώο'),
    (r) => r.r.a.maint?.next || null,
  ),
  numCol(
    'vehicle',
    w(
      'left',
      'Μέρες ως τη συντήρηση',
      'Πόσες μέρες μένουν',
      'Από τη μέρα του πίνακα ως την επόμενη συντήρηση. Με μείον έχει περάσει',
    ),
    (r) => r.left,
    { add: false, signed: true },
  ),
  numCol(
    'vehicle',
    w('km', 'Χιλιόμετρα', 'Η τελευταία ένδειξη του οδόμετρου', 'Από το μητρώο'),
    (r) => r.r.a.km ?? null,
    { add: false },
  ),
  numCol(
    'vehicle',
    w(
      'dist',
      'Χιλιόμετρα στο διάστημα',
      'Πόσα χιλιόμετρα έγραψε στο διάστημα',
      'Η μεγαλύτερη μείον τη μικρότερη ένδειξη των καυσίμων και των χιλιομέτρων',
      'Όχημα με λιγότερες από δύο ενδείξεις στο διάστημα δείχνει «—»',
    ),
    (r) => r.dist,
  ),
  textCol(
    'vehicle',
    w('driver', 'Οδηγός', 'Αν έχει οδηγό', 'Από το μητρώο'),
    (r) => (r.r.a.driver ? 'έχει' : 'δεν έχει'),
    true,
  ),
];

/** «Όχημα». */
export const VEHICLE = source<VehicleRec>('vehicle', cols, items);

// The records of «Όχημα»: one vehicle of the register.
//
// Purpose: `VEHICLE` = columns and records.
// Does NOT: list the history lines (aev.ts) or change the register.
// Owner layer: core/tableview/things (pure).
// Why: the vehicles, the maintenance rule and the status are those of «Οχήματα». The name of the driver shows
//   (@decision Michael 1/1: «all data»).
// Covering tests: test/tableview-things.test.ts, test/tableview-things-register.test.ts.
import { assetCfgOf, registry } from '../../assets/assets';
import { driverText, vehMaint, vehStatus, type VMaint } from '../../assets/vehicles';
import { personMap } from '../../duty/indexes';
import type { AssetEvent } from '../../model/assets';
import type { AppState } from '../../model/state';
import { fieldsFor } from '../../people/ownFields';
import { PAGE } from '../columnsMeta';
import { assetCols, assetRec, extraCols, type AssetRec } from './assetCols';
import { dateCol, numCol, setCol, source, textCol, type Words } from './make';
import { ownThingCols } from './ownCols';
import type { ThingCol, ThingCtx } from './types';

interface VehicleRec extends AssetRec {
  left: number | null;
  /** Kilometres between the first and the last reading of the period; null with fewer than two. */
  dist: number | null;
  maint: VMaint;
  /** A fuel or a reading in the period. */
  moved: boolean;
  /** Litres of the fuels of the period; null with none. */
  litres: number | null;
  /** Maintenances written in the period. */
  services: number;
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

/** The history lines of the period, by item. */
function periodLog(log: AssetEvent[], from: string, to: string): Map<string, AssetEvent[]> {
  const by = new Map<string, AssetEvent[]>();
  for (const e of log) {
    if (e.date < from || e.date > to) continue;
    const l = by.get(e.aid);
    if (l) l.push(e);
    else by.set(e.aid, [e]);
  }
  return by;
}

function items({ s, from, to, ref }: ThingCtx): VehicleRec[] {
  const at = { pm: personMap(s.people), cfg: assetCfgOf(s.settings, s), ref };
  const byItem = periodLog(s.assetLog || [], from, to);
  return registry(s)
    .filter((r) => r.cat?.kind === 'vehicle' && !r.a.gone)
    .map((r): VehicleRec => {
      const log = byItem.get(r.a.id) || [];
      const km = log.flatMap((e) => ((e.what === 'km' || e.what === 'fuel') && e.km != null ? [e.km] : []));
      const litres = log.flatMap((e) => (e.what === 'fuel' && e.litres != null ? [e.litres] : []));
      const maint = vehMaint(r.a, r.cat, ref, at.cfg.warnDays);
      const readOn = r.a.kmOn;
      return {
        key: r.key,
        label: r.a.plate || r.a.no || '—',
        ...assetRec(s, r, at),
        maint,
        left: maint.days,
        dist: km.length > 1 ? Math.max(...km) - Math.min(...km) : null,
        moved: (!!readOn && readOn >= from && readOn <= to) || log.some((e) => e.what === 'km' || e.what === 'fuel'),
        litres: litres.length ? litres.reduce((sum, n) => sum + n, 0) : null,
        services: log.filter((e) => e.what === 'maint').length,
      };
    });
}

const first = (): ThingCol<VehicleRec>[] => [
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
      'Η μεγαλύτερη μείον τη μικρότερη ένδειξη των καυσίμων και των χιλιομέτρων. Όχημα με λιγότερες από δύο ενδείξεις στο διάστημα δείχνει «—»',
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

const HOURS = '. Σε όχημα που μετρά ώρες είναι ώρες';

const more = (): ThingCol<VehicleRec>[] => [
  textCol(
    'vehicle',
    w('who', 'Όνομα οδηγού', 'Ποιος το οδηγεί', 'Από το μητρώο'),
    (r) => driverText(r.s, r.r.a.driver) || null,
    true,
  ),
  dateCol(
    'vehicle',
    w('kmOn', 'Ημέρα τελευταίας ένδειξης', 'Πότε διαβάστηκε το οδόμετρο', 'Από το μητρώο'),
    (r) => r.r.a.kmOn || null,
  ),
  dateCol(
    'vehicle',
    w('lastMaint', 'Τελευταία συντήρηση', 'Πότε έγινε η τελευταία συντήρηση', 'Από το μητρώο'),
    (r) => r.r.a.maint?.last || null,
  ),
  numCol(
    'vehicle',
    w('lastKm', 'Χιλιόμετρα τελευταίας συντήρησης', 'Η ένδειξη στην τελευταία συντήρηση', 'Από το μητρώο' + HOURS),
    (r) => r.r.a.maint?.lastKm ?? null,
    { add: false },
  ),
  numCol(
    'vehicle',
    w('nextKm', 'Χιλιόμετρα επόμενης συντήρησης', 'Η ένδειξη που θέλει συντήρηση', 'Από το μητρώο' + HOURS),
    (r) => r.r.a.maint?.nextKm ?? null,
    { add: false },
  ),
  numCol(
    'vehicle',
    w(
      'kmLeft',
      'Χιλιόμετρα ως τη συντήρηση',
      'Πόσα μένουν ως τη συντήρηση',
      'Η ένδειξη της επόμενης συντήρησης μείον την τελευταία ένδειξη. Με μείον έχει περάσει' + HOURS,
    ),
    (r) => r.maint.kmLeft,
    { add: false, signed: true },
  ),
  setCol(
    'vehicle',
    w('needs', 'Θέλει συντήρηση', 'Η συντήρηση πλησιάζει ή πέρασε', 'Με την ημέρα ή τα χιλιόμετρα, όπως στα «Οχήματα»'),
    (r) => r.maint.st === 'soon' || r.maint.st === 'overdue',
  ),
  textCol(
    'vehicle',
    w('status', 'Ένδειξη στα Οχήματα', 'Το σήμα του οχήματος στη λίστα', 'Όπως στα «Οχήματα», τη μέρα του πίνακα'),
    (r) => vehStatus(r.r.a, r.r.cat, r.s.assetLog, r.ref, r.cfg.warnDays).text,
    true,
  ),
  setCol(
    'vehicle',
    w('moved', 'Κινήθηκε στο διάστημα', 'Γράφτηκαν καύσιμα ή χιλιόμετρα στο διάστημα', 'Από το ιστορικό του μητρώου'),
    (r) => r.moved,
  ),
  numCol(
    'vehicle',
    w('litres', 'Λίτρα στο διάστημα', 'Τα λίτρα των καυσίμων του διαστήματος', 'Από το ιστορικό του μητρώου'),
    (r) => r.litres,
  ),
  numCol(
    'vehicle',
    w(
      'services',
      'Συντηρήσεις στο διάστημα',
      'Πόσες συντηρήσεις γράφτηκαν στο διάστημα',
      'Από το ιστορικό του μητρώου',
    ),
    (r) => r.services,
  ),
];

/** The own fields of the driver: he is the man a vehicle row is about, also when another one holds it. */
const driverCols = (s: AppState): ThingCol<VehicleRec>[] =>
  ownThingCols<VehicleRec>(
    'vehicle',
    fieldsFor(s, 'p'),
    (r, f) => {
      const d = r.r.a.driver;
      if (d?.k === 'person') return 'p:' + d.pid;
      return d && f.who !== 'p' ? 'c:' + d.cid : null;
    },
    false,
    'Από την καρτέλα του οδηγού',
  );

const cols = (s: AppState): ThingCol<VehicleRec>[] => [
  ...first(),
  ...assetCols<VehicleRec>('vehicle', s, ['no', 'holder', 'holderKind']),
  ...more(),
  ...assetCols<VehicleRec>('vehicle', s, ['why', 'accs', 'place', 'note']),
  ...extraCols<VehicleRec>('vehicle', s),
  ...driverCols(s),
];

/** «Όχημα». */
export const VEHICLE = source<VehicleRec>('vehicle', cols, items);

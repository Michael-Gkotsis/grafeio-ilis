// The small dialogs of a vehicle: fill-up, kilometres, maintenance (with km), immobile or in repair, and the driver.
// Purpose: `FuelDialog`, `KmDialog`, `VehicleMaintDialog`, `VehicleStateDialog` and `DriverDialog` write one event each.
// Does NOT: edit the data of the vehicle (VehicleEditDialog.tsx) or hold state outside the form.
// Owner layer: renderer/features/asset-edit. Why: ported from main (screens/vehicles.ts, #348, phase 5). A reading lower
//   than the last one only warns: it never blocks (the odometer may be changed).
// Covering test: test/screens-assets.test.ts, test/vehicles.test.ts.
import { useState } from 'react';
import { addMonths } from '../../../../core/assets/assets';
import { driverText, numTxt, unitTxt, vehName } from '../../../../core/assets/vehicles';
import { dmy } from '../../../../core/lib/dates';
import type { Asset } from '../../../../core/model/assets';
import { missingOf } from '../../../shared/lib/missingOf';
import { useStore } from '../../../shared/model';
import { Alert, Button, DateField, Dialog, Select, type ValueEvent } from '../../../shared/ui';
import { numOr, onDateRequired, openKinds } from '../model/assetForm';
import { assetRef, useAssetDo } from '../model/useAssetDo';
import { PickWho, type Picked } from './PickWho';
import type { OneRowProps } from './MaintDialog';
import { sideShown } from '../../../shared/lib/functions';

/** «Άκυρο» and «Αποθήκευση»; `missing` (empty = nothing is missing) greys the save button and says why. */
const CANCEL_SAVE = (onClose: () => void, save: () => void, missing = '') => (
  <>
    <Button variant="outline" onClick={onClose}>
      Άκυρο
    </Button>
    <Button disabled={!!missing} why={missing} onClick={save}>
      Αποθήκευση
    </Button>
  </>
);

/** Is the new reading lower than the last one (and not older)? Then the dialog warns. */
const lowerThanLast = (a: Asset, k: number | undefined, date: string): boolean =>
  k != null && a.km != null && k < a.km && (!a.kmOn || date >= a.kmOn);

/** One date field with its label. */
function DateRow({ id, label, value, set }: { id: string; label: string; value: string; set: (v: string) => void }) {
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      <DateField id={id} value={value} onChange={onDateRequired(set)} />
    </div>
  );
}
/** One number field with its label. */
function NumRow(p: { id: string; label: string; value: string; set: (v: string) => void; w: number; focus?: boolean }) {
  return (
    <div className="field">
      <label className="field__label" htmlFor={p.id}>
        {p.label}
      </label>
      <input
        id={p.id}
        className="ui-input"
        inputMode="decimal"
        value={p.value}
        onChange={(e) => p.set(e.target.value)}
        data-autofocus={p.focus ? '' : undefined}
        style={{ maxWidth: p.w + 'px' }}
      />
    </div>
  );
}

/** A fill-up: litres and the odometer. */
export function FuelDialog({ row, onClose }: OneRowProps) {
  const { today } = useStore();
  const doIt = useAssetDo();
  const a = row.a;
  const u = unitTxt(row.cat);
  const [date, setDate] = useState<string>(today);
  const [litres, setLitres] = useState('');
  const [km, setKm] = useState(a.km != null ? String(a.km) : '');
  const l = numOr(litres);
  const k = numOr(km);
  const back = lowerThanLast(a, k, date);
  const nm = vehName(a);
  const save = () =>
    doIt(
      { t: 'assetFuel', ...assetRef(row), date, litres: l!, km: k },
      'Γέμισμα ' + nm + ': ' + numTxt(l!) + ' λίτρα',
      back ? 'τα ' + u + ' είναι λιγότερα από τα προηγούμενα (' + numTxt(a.km!) + ').' : undefined,
      onClose,
    );
  return (
    <Dialog
      title={'Γέμισμα · ' + nm}
      onClose={onClose}
      footer={CANCEL_SAVE(
        onClose,
        save,
        missingOf([
          ['Λίτρα', l],
          ['Ημερομηνία', date],
        ]),
      )}
    >
      <div className="stack">
        <div className="field-row">
          <DateRow id="vf-d" label="Ημερομηνία" value={date} set={setDate} />
          <NumRow id="vf-l" label="Λίτρα" value={litres} set={setLitres} w={110} focus />
          <NumRow id="vf-k" label={row.cat?.hours ? 'Ώρες κινητήρα' : 'Χιλιόμετρα'} value={km} set={setKm} w={130} />
        </div>
        {back && (
          <Alert tone="warn">
            Τα {u} είναι λιγότερα από τα προηγούμενα ({numTxt(a.km!)}). Μπορείς να συνεχίσεις.
          </Alert>
        )}
        <p className="note" style={{ margin: 0 }}>
          Γράφεται γέμισμα στο ιστορικό και ενημερώνονται τα {u} του οχήματος.
        </p>
      </div>
    </Dialog>
  );
}

/** A reading of the kilometres (or engine hours). */
export function KmDialog({ row, onClose }: OneRowProps) {
  const { today } = useStore();
  const doIt = useAssetDo();
  const a = row.a;
  const u = unitTxt(row.cat);
  const [date, setDate] = useState<string>(today);
  const [km, setKm] = useState('');
  const k = numOr(km);
  const back = lowerThanLast(a, k, date);
  const nm = vehName(a);
  const save = () =>
    doIt(
      { t: 'assetKm', ...assetRef(row), date, km: k! },
      nm + ': ' + numTxt(k!) + ' ' + u,
      back ? 'τα ' + u + ' είναι λιγότερα από τα προηγούμενα.' : undefined,
      onClose,
    );
  return (
    <Dialog
      title={(row.cat?.hours ? 'Ώρες κινητήρα · ' : 'Χιλιόμετρα · ') + nm}
      onClose={onClose}
      footer={CANCEL_SAVE(
        onClose,
        save,
        missingOf([
          ['Ένδειξη', k != null],
          ['Ημερομηνία', date],
        ]),
      )}
    >
      <div className="stack">
        <div className="field-row">
          <DateRow id="vk-d" label="Ημερομηνία" value={date} set={setDate} />
          <NumRow
            id="vk-k"
            label={'Ένδειξη (τώρα ' + (a.km != null ? numTxt(a.km) : '—') + ')'}
            value={km}
            set={setKm}
            w={150}
            focus
          />
        </div>
        {back && <Alert tone="warn">Τα {u} είναι λιγότερα από τα προηγούμενα. Μπορείς να συνεχίσεις.</Alert>}
      </div>
    </Dialog>
  );
}

/** The maintenance of a vehicle is done: date, and the km if known. */
export function VehicleMaintDialog({ row, onClose }: OneRowProps) {
  const { today } = useStore();
  const doIt = useAssetDo();
  const a = row.a;
  const c = row.cat;
  const u = unitTxt(c);
  const [date, setDate] = useState<string>(today);
  const [km, setKm] = useState(a.km != null ? String(a.km) : '');
  const [note, setNote] = useState('');
  const k = numOr(km);
  const every = a.maint?.every ?? c?.every;
  const nd = every && date ? addMonths(date, every) : '';
  const nk = k != null && c?.everyKm ? k + c.everyKm : undefined;
  const nm = vehName(a);
  const next = [nd && dmy(nd) + ' (κάθε ' + every + ' μήνες)', nk != null && 'στα ' + numTxt(nk) + ' ' + u]
    .filter(Boolean)
    .join(' ή ');
  const save = () =>
    doIt(
      { t: 'assetMaint', ...assetRef(row), date, km: k, note },
      'Συντήρηση ' + nm + ' ' + dmy(date),
      undefined,
      onClose,
    );
  return (
    <Dialog
      title={'Έγινε συντήρηση · ' + nm}
      onClose={onClose}
      footer={CANCEL_SAVE(onClose, save, missingOf([['Ημερομηνία', date]]))}
    >
      <div className="stack">
        <div className="field-row">
          <DateRow id="vm-d" label="Ημερομηνία συντήρησης" value={date} set={setDate} />
          <NumRow
            id="vm-k"
            label={(c?.hours ? 'Ώρες κινητήρα' : 'Χιλιόμετρα') + ' (προαιρετικά)'}
            value={km}
            set={setKm}
            w={150}
          />
        </div>
        <div className="field">
          <label className="field__label" htmlFor="vm-n">
            Σημείωση (προαιρετικά)
          </label>
          <input
            id="vm-n"
            className="ui-input"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="π.χ. λάδια και φίλτρα, ΕΜΑ"
          />
        </div>
        <p className="note" style={{ margin: 0 }}>
          {nd || nk != null
            ? 'Επόμενη συντήρηση: ' + next + ' · όποιο έρθει πρώτο.'
            : 'Δεν έχει οριστεί «κάθε Ν μήνες» ή «κάθε Ν ' +
              u +
              '» (στο «Άλλαξε» ή στην κατηγορία): θα γραφτεί μόνο η τελευταία συντήρηση.'}
        </p>
      </div>
    </Dialog>
  );
}

/** The vehicle is immobile or in repair, with a reason. */
export function VehicleStateDialog({ row, mode, onClose }: OneRowProps & { mode: 'immobile' | 'repair' }) {
  const { today } = useStore();
  const doIt = useAssetDo();
  const [why, setWhy] = useState('');
  const [date, setDate] = useState<string>(today);
  const imm = mode === 'immobile';
  const nm = vehName(row.a);
  const save = () =>
    doIt(
      { t: 'assetState', ...assetRef(row), state: imm ? 'immobile' : 'repair', why, date },
      nm + ': ' + (imm ? 'ακινησία' : 'προς επισκευή'),
      undefined,
      onClose,
    );
  return (
    <Dialog
      title={(imm ? 'Ακινησία · ' : 'Προς επισκευή · ') + nm}
      onClose={onClose}
      footer={CANCEL_SAVE(onClose, save)}
    >
      <div className="stack">
        <DateRow id="vs-d" label="Ημερομηνία" value={date} set={setDate} />
        <div className="field">
          <label className="field__label" htmlFor="vs-w">
            Λόγος (προαιρετικά)
          </label>
          <input
            id="vs-w"
            className="ui-input"
            value={why}
            onChange={(e) => setWhy(e.target.value)}
            placeholder={imm ? 'π.χ. μπαταρίες, έλλειψη ανταλλακτικού' : 'π.χ. κιβώτιο ταχυτήτων'}
            data-autofocus=""
          />
        </div>
      </div>
    </Dialog>
  );
}

const DRIVER_KINDS: [string, string][] = [
  ['soldier', 'Οπλίτης'],
  ['cadre', 'Στέλεχος'],
  ['none', 'Κανείς'],
];

/** Who drives the vehicle: a soldier, a cadre member, or nobody. */
export function DriverDialog({ row, onClose }: OneRowProps) {
  const { state, today } = useStore();
  const doIt = useAssetDo();
  const [kind, setKind] = useState(() => (sideShown(state.settings, 'p') ? 'soldier' : 'cadre'));
  const [who, setWho] = useState<Picked | null>(null);
  const [date, setDate] = useState<string>(today);
  const nm = vehName(row.a);
  const ready = kind === 'none' || !!who;
  const save = () =>
    doIt(
      { t: 'assetDriver', ...assetRef(row), date, driver: kind === 'none' ? null : who!.h },
      nm + ': ' + (kind === 'none' ? 'χωρίς οδηγό' : 'οδηγός ' + who!.label),
      undefined,
      onClose,
    );
  return (
    <Dialog
      title={'Οδηγός · ' + nm}
      onClose={onClose}
      footer={CANCEL_SAVE(onClose, save, ready ? '' : 'Λείπει: Ποιος οδηγεί')}
    >
      <div className="stack">
        <p className="note" style={{ margin: 0 }}>
          Τώρα: <b>{row.a.driver ? driverText(state, row.a.driver) : 'χωρίς οδηγό'}</b>
        </p>
        <div className="field">
          <label className="field__label" htmlFor="vd-k">
            Ποιος οδηγεί
          </label>
          <Select
            id="vd-k"
            className="ui-input"
            value={kind}
            onChange={(e: ValueEvent) => {
              setKind(e.target.value);
              setWho(null);
            }}
          >
            {openKinds(DRIVER_KINDS, state.settings, kind).map(([v, label]) => (
              <option key={v} value={v}>
                {label}
              </option>
            ))}
          </Select>
        </div>
        {(kind === 'soldier' || kind === 'cadre') && <PickWho kind={kind} id="vd-p" who={who} onPick={setWho} />}
        <DateRow id="vd-d" label="Ημερομηνία" value={date} set={setDate} />
      </div>
    </Dialog>
  );
}

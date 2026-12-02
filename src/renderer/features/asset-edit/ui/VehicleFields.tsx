// The fields of the «Νέο όχημα» dialog.
// Purpose: `VehicleFields` draws the category, type, plate, kilometres, maintenance and extra fields of one vehicle.
// Does NOT: hold the form (the dialog does) or save.
// Owner layer: renderer/features/asset-edit. Why: split from VehicleEditDialog.tsx to keep each function under the size limit.
// Covering test: test/screens-assets.test.ts.
import { numTxt, unitTxt } from '../../../../core/assets/vehicles';
import type { AssetCat, AssetCfg } from '../../../../core/model/assets';
import { ChoiceField, DateField, Select, type ValueEvent } from '../../../shared/ui';
import { onDate } from '../model/assetForm';
import { ExtraFields } from './ExtraFields';
import type { VehicleForm, VehicleTextKey } from '../model/vehicleEditForm';

/** One text field of the form. */
function TextField(p: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  ph?: string;
  max?: number;
  num?: boolean;
  focus?: boolean;
}) {
  return (
    <div className="field" style={p.max ? { maxWidth: p.max + 'px' } : undefined}>
      <label className="field__label" htmlFor={'ve-' + p.id}>
        {p.label}
      </label>
      <input
        id={'ve-' + p.id}
        className="ui-input"
        value={p.value}
        placeholder={p.ph || ''}
        inputMode={p.num ? 'decimal' : undefined}
        data-autofocus={p.focus ? '' : undefined}
        onChange={(e) => p.onChange(e.target.value)}
      />
    </div>
  );
}

/** Props of `VehicleFields`. */
export interface VehicleFieldsProps {
  f: VehicleForm;
  cfg: AssetCfg;
  set: <K extends keyof VehicleForm>(k: K, v: VehicleForm[K]) => void;
}

/** What every row of fields needs. */
interface RowProps {
  f: VehicleForm;
  cat: AssetCat | undefined;
  text: (k: VehicleTextKey) => (v: string) => void;
  set: <K extends keyof VehicleForm>(k: K, v: VehicleForm[K]) => void;
}

/** Category, type, plate and kilometres (or engine hours). */
function TopRow({ f, cat, text, set, cfg }: RowProps & { cfg: AssetCfg }) {
  const vcats = cfg.cats.filter((c) => c.kind === 'vehicle');
  return (
    <div className="field-row">
      <div className="field">
        <label className="field__label" htmlFor="ve-cat">
          Κατηγορία
        </label>
        <Select id="ve-cat" className="ui-input" value={f.cat} onChange={(e: ValueEvent) => set('cat', e.target.value)}>
          {vcats.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      </div>
      <ChoiceField
        id="ve-type"
        label="Τύπος"
        value={f.type}
        options={cat?.types || []}
        onChange={text('type')}
        otherLabel="Άλλος τύπος (γράψε τον)…"
        placeholder="π.χ. ΜΑΝ 6t"
      />
      <TextField id="plate" label="Πινακίδα" value={f.plate} onChange={text('plate')} ph="ΕΣ 12345" focus />
      <TextField
        id="km"
        label={cat?.hours ? 'Ώρες κινητήρα' : 'Χιλιόμετρα'}
        value={f.km}
        onChange={text('km')}
        num
        max={130}
      />
    </div>
  );
}

/** Maintenance: every N months, the last and next date, the last and next reading. */
function MaintRow({ f, cat, text }: RowProps) {
  const unit = unitTxt(cat);
  return (
    <div className="field-row">
      <TextField
        id="every"
        label="Συντήρηση κάθε (μήνες)"
        value={f.every}
        onChange={text('every')}
        ph={String(cat?.every || '')}
        max={150}
      />
      <div className="field">
        <label className="field__label" htmlFor="ve-last">
          Τελευταία συντήρηση
        </label>
        <DateField id="ve-last" value={f.last} onChange={onDate(text('last'))} />
      </div>
      <div className="field">
        <label className="field__label" htmlFor="ve-next">
          Επόμενη (ημερομηνία)
        </label>
        <DateField id="ve-next" value={f.next} onChange={onDate(text('next'))} />
      </div>
      <TextField id="lastKm" label={'Τελευταία στα ' + unit} value={f.lastKm} onChange={text('lastKm')} num max={130} />
      <TextField
        id="nextKm"
        label={'Επόμενη στα ' + unit}
        value={f.nextKm}
        onChange={text('nextKm')}
        num
        max={130}
        ph={cat?.everyKm ? 'κάθε ' + numTxt(cat.everyKm) : ''}
      />
    </div>
  );
}

/** The fields. */
export function VehicleFields({ f, cfg, set }: VehicleFieldsProps) {
  const cat = cfg.cats.find((c) => c.id === f.cat);
  const text = (k: VehicleTextKey) => (v: string) => set(k, v);
  const rowProps: RowProps = { f, cat, text, set };
  return (
    <div className="stack">
      <TopRow {...rowProps} cfg={cfg} />
      <MaintRow {...rowProps} />
      <ExtraFields fields={cat?.fields || []} values={f.extra} idPrefix="ve-x-" onChange={(v) => set('extra', v)} />
      <TextField
        id="acc"
        label="Παρελκόμενα"
        value={f.acc}
        onChange={text('acc')}
        ph="π.χ. τρίγωνο, πυροσβεστήρας, φαρμακείο, γρύλος, ρεζέρβα"
      />
      <TextField id="note" label="Παρατηρήσεις" value={f.note} onChange={text('note')} />
      <p className="note" style={{ margin: 0 }}>
        Κάτοχος, οδηγός, ακινησία και επισκευή αλλάζουν από τα κουμπιά της καρτέλας.
      </p>
    </div>
  );
}

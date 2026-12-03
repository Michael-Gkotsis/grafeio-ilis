// The fields of the «Νέο όχημα» dialog, in four sections.
// Purpose: `VehicleFields` draws the basics (category, type, plate, kilometres, own fields), the maintenance, the usual
//   accessories (ticks with a quantity) and the notes of one vehicle.
// Does NOT: hold the form (the dialog does) or save.
// Owner layer: renderer/features/asset-edit. Why: split from VehicleEditDialog.tsx to keep each function under the size limit;
//   sections as in «Οπλισμός» (#383, Michael 24/11).
// Covering test: test/screens-assets.test.ts, test/oximata-redesign.test.ts.
import { numTxt, unitTxt } from '../../../../core/assets/vehicles';
import type { AssetCat, AssetCfg } from '../../../../core/model/assets';
import { DateField, Select, type ValueEvent } from '../../../shared/ui';
import { onDate } from '../model/assetForm';
import type { VehicleForm, VehicleTextKey } from '../model/vehicleEditForm';
import { ExtraFields } from './ExtraFields';
import { AccPicker, Sec, TypeField } from './FormParts';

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
  /** The type is typed as a new one («+ Νέος τύπος…»). */
  newT: boolean;
  setNewT: (v: boolean) => void;
  /** The accessories were touched: the list is written, not the old text. */
  touchAccs: () => void;
}

/** What every section needs. */
interface SecProps {
  f: VehicleForm;
  cat: AssetCat | undefined;
  text: (k: VehicleTextKey) => (v: string) => void;
  set: VehicleFieldsProps['set'];
}

/** Category, type, plate, kilometres (or engine hours) and the own fields of the category. */
function BasicSection({
  f,
  cat,
  text,
  set,
  cfg,
  newT,
  setNewT,
}: SecProps & Pick<VehicleFieldsProps, 'cfg' | 'newT' | 'setNewT'>) {
  const vcats = cfg.cats.filter((c) => c.kind === 'vehicle');
  return (
    <Sec t="Βασικά">
      <div className="field-row">
        <div className="field">
          <label className="field__label" htmlFor="ve-cat">
            Κατηγορία
          </label>
          <Select
            id="ve-cat"
            className="ui-input"
            value={f.cat}
            onChange={(e: ValueEvent) => {
              set('cat', e.target.value);
              setNewT(false);
            }}
          >
            {vcats.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </div>
        <TypeField
          id="ve-type"
          label="Τύπος"
          types={cat?.types || []}
          value={f.type}
          onChange={(v) => set('type', v)}
          newT={newT}
          setNewT={setNewT}
          ph="π.χ. ΜΑΝ 6t"
          newLabel="+ Νέος τύπος…"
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
      <ExtraFields fields={cat?.fields || []} values={f.extra} idPrefix="ve-x-" onChange={(v) => set('extra', v)} />
    </Sec>
  );
}

/** Maintenance: every N months, the last and next date, the last and next reading. */
function MaintSection({ f, cat, text }: SecProps) {
  const unit = unitTxt(cat);
  return (
    <Sec t="Συντήρηση">
      <div className="field-row">
        <TextField
          id="every"
          label="Κάθε (μήνες)"
          value={f.every}
          onChange={text('every')}
          ph={cat?.every ? cat.every + ' (της κατηγορίας)' : ''}
          max={170}
        />
        <div className="field">
          <label className="field__label" htmlFor="ve-last">
            Τελευταία
          </label>
          <DateField id="ve-last" clearable value={f.last} onChange={onDate(text('last'))} />
        </div>
        <div className="field">
          <label className="field__label" htmlFor="ve-next">
            Επόμενη (ημερομηνία)
          </label>
          <DateField id="ve-next" clearable value={f.next} onChange={onDate(text('next'))} />
        </div>
      </div>
      <div className="field-row">
        <TextField
          id="lastKm"
          label={'Τελευταία στα ' + unit}
          value={f.lastKm}
          onChange={text('lastKm')}
          num
          max={150}
        />
        <TextField
          id="nextKm"
          label={'Επόμενη στα ' + unit}
          value={f.nextKm}
          onChange={text('nextKm')}
          num
          max={150}
          ph={cat?.everyKm ? 'κάθε ' + numTxt(cat.everyKm) : ''}
        />
      </div>
    </Sec>
  );
}

/** The fields. */
export function VehicleFields({ f, cfg, set, newT, setNewT, touchAccs }: VehicleFieldsProps) {
  const cat = cfg.cats.find((c) => c.id === f.cat);
  const text = (k: VehicleTextKey) => (v: string) => set(k, v);
  const sp: SecProps = { f, cat, text, set };
  return (
    <div className="op__form" data-asset-form="">
      <BasicSection {...sp} cfg={cfg} newT={newT} setNewT={setNewT} />
      <MaintSection {...sp} />
      <Sec t="Παρελκόμενα">
        <AccPicker
          cat={cat}
          value={f.accs}
          onChange={(l) => {
            touchAccs();
            set('accs', l);
          }}
        />
      </Sec>
      <Sec t="Παρατηρήσεις">
        <TextField id="note" label="Παρατηρήσεις" value={f.note} onChange={text('note')} />
        <p className="note" style={{ margin: 0 }}>
          Κάτοχος, οδηγός, ακινησία και επισκευή αλλάζουν από τα κουμπιά της καρτέλας.
        </p>
      </Sec>
    </div>
  );
}

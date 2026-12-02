// The fields of the «Νέο είδος στο μητρώο» dialog.
// Purpose: `AssetFields` draws the category, type, number, place, maintenance and extra fields of one item.
// Does NOT: hold the form (the dialog does) or save.
// Owner layer: renderer/features/asset-edit. Why: split from AssetEditDialog.tsx to keep each function under the size limit.
// Covering test: test/screens-assets.test.ts.
import type { AssetRow } from '../../../../core/assets/assets';
import type { AssetCat, AssetCfg } from '../../../../core/model/assets';
import { Alert, ChoiceField, DateField, Select, type ValueEvent } from '../../../shared/ui';
import { onDate } from '../model/assetForm';
import { ExtraFields } from './ExtraFields';
import type { AssetForm, TextKey } from '../model/assetEditForm';

/** One text field of the form. */
export function TextField(p: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  ph?: string;
  max?: number;
}) {
  return (
    <div className="field" style={p.max ? { maxWidth: p.max + 'px' } : undefined}>
      <label className="field__label" htmlFor={'ae-' + p.id}>
        {p.label}
      </label>
      <input
        id={'ae-' + p.id}
        className="ui-input"
        value={p.value}
        disabled={!!p.disabled}
        placeholder={p.ph || ''}
        onChange={(e) => p.onChange(e.target.value)}
      />
    </div>
  );
}

/** What every row of fields needs. */
interface RowProps {
  f: AssetForm;
  cat: AssetCat | undefined;
  /** The item is the main weapon of a person: number, type and rack are changed from the «Όπλα» sheet. */
  linked: boolean;
  text: (k: TextKey) => (v: string) => void;
  set: <K extends keyof AssetForm>(k: K, v: AssetForm[K]) => void;
}

/** Category, type, number and quantity, and the warning about a doubled number. */
function IdentityRows({
  f,
  cat,
  linked,
  text,
  set,
  cfg,
  typeLocked,
  dupHolders,
}: RowProps & { cfg: AssetCfg; typeLocked: boolean; dupHolders: string[] }) {
  const weapon = cat?.kind === 'weapon';
  return (
    <>
      <div className="field-row">
        <div className="field">
          <label className="field__label" htmlFor="ae-cat">
            Κατηγορία
          </label>
          <Select
            id="ae-cat"
            className="ui-input"
            value={f.cat}
            onChange={(e: ValueEvent) => set('cat', e.target.value)}
          >
            {cfg.cats
              .filter((c) => c.kind !== 'vehicle' || c.id === f.cat)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </Select>
        </div>
        {typeLocked ? (
          <TextField id="type" label="Τύπος" value={f.type} onChange={text('type')} disabled />
        ) : (
          <ChoiceField
            id="ae-type"
            label="Τύπος"
            value={f.type}
            options={cat?.types || []}
            onChange={text('type')}
            otherLabel="Άλλος τύπος (γράψε τον)…"
            placeholder="π.χ. G3A3"
          />
        )}
        <TextField
          id="no"
          label="Αριθμός"
          value={f.no}
          onChange={text('no')}
          disabled={linked}
          ph="αριθμός όπλου / σειριακός"
        />
        {!weapon && <TextField id="qty" label="Ποσότητα" value={f.qty} onChange={text('qty')} ph="1" max={90} />}
      </div>
      {dupHolders.length > 0 && (
        <Alert tone="warn">Ο αριθμός υπάρχει ήδη στο μητρώο ({dupHolders.join(', ')}). Μπορείς να συνεχίσεις.</Alert>
      )}
    </>
  );
}

/** Rack, rack position, place and the place word of the unit file. */
function PlaceRow({ f, cat, linked, text }: RowProps) {
  const weapon = cat?.kind === 'weapon';
  return (
    <div className="field-row">
      {weapon && (
        <TextField
          id="rack"
          label="Οπλοβαστός"
          value={f.rack}
          onChange={text('rack')}
          disabled={linked}
          ph="Ε"
          max={110}
        />
      )}
      {weapon && (
        <TextField
          id="wpos"
          label="Θέση οπλοβαστού"
          value={f.wpos}
          onChange={text('wpos')}
          disabled={linked}
          ph="23"
          max={130}
        />
      )}
      <TextField
        id="place"
        label="Θέση (κιβώτιο, αποθήκη…)"
        value={f.place}
        onChange={text('place')}
        ph="π.χ. ΚΙΒΩΤΙΟ 53"
      />
      <TextField
        id="fileWord"
        label="Λέξη θέσης στο αρχείο μονάδας"
        value={f.fileWord}
        onChange={text('fileWord')}
        ph="π.χ. Α.Ο"
      />
    </div>
  );
}

/** Maintenance every N months, the last and the next date, and «war only». */
function MaintRow({ f, cat, text, set }: RowProps) {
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
        <label className="field__label" htmlFor="ae-last">
          Τελευταία συντήρηση
        </label>
        <DateField id="ae-last" value={f.last} onChange={onDate(text('last'))} />
      </div>
      <div className="field">
        <label className="field__label" htmlFor="ae-next">
          Επόμενη συντήρηση
        </label>
        <DateField id="ae-next" value={f.next} onChange={onDate(text('next'))} />
      </div>
      <label className="check" style={{ alignSelf: 'end', paddingBottom: '8px' }}>
        <input type="checkbox" checked={f.warOnly} onChange={(e) => set('warOnly', e.target.checked)} />
        <span>Μόνο εμπόλεμη περίοδο</span>
      </label>
    </div>
  );
}

/** Props of `AssetFields`. */
export interface AssetFieldsProps {
  f: AssetForm;
  cfg: AssetCfg;
  /** The record being changed (empty = a new one). */
  row?: AssetRow;
  /** Holders of the same number (empty = no double). */
  dupHolders: string[];
  set: <K extends keyof AssetForm>(k: K, v: AssetForm[K]) => void;
}

/** The fields. */
export function AssetFields({ f, cfg, row, dupHolders, set }: AssetFieldsProps) {
  const linked = !!row?.link;
  const cat: AssetCat | undefined = cfg.cats.find((c) => c.id === f.cat);
  const text = (k: TextKey) => (v: string) => set(k, v);
  const rowProps: RowProps = { f, cat, linked, text, set };
  return (
    <div className="stack">
      {linked && (
        <p className="note" style={{ margin: 0 }}>
          Κύριο όπλο από το Δυναμολόγιο: ο αριθμός, ο τύπος και η θέση οπλοβαστού αλλάζουν από την καρτέλα «Όπλα».
        </p>
      )}
      <IdentityRows {...rowProps} cfg={cfg} typeLocked={linked && !!row?.a.type} dupHolders={dupHolders} />
      <PlaceRow {...rowProps} />
      <MaintRow {...rowProps} />
      <ExtraFields fields={cat?.fields || []} values={f.extra} idPrefix="ae-x-" onChange={(v) => set('extra', v)} />
      <TextField
        id="acc"
        label="Παρελκόμενα"
        value={f.acc}
        onChange={text('acc')}
        ph="π.χ. 2 γεμιστήρες, λόγχη, ιμάντας"
      />
      <TextField id="note" label="Παρατηρήσεις" value={f.note} onChange={text('note')} />
    </div>
  );
}

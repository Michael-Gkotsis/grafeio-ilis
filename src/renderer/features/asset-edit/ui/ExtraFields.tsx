// The «extra fields» of a category (e.g. «Αριθμός κάνης») in the dialogs of an item or a vehicle.
// Purpose: `ExtraFields` draws one text box per field of the category, keyed by the field id.
// Does NOT: hold the values (the dialog does).
// Owner layer: renderer/features/asset-edit. Why: the two edit dialogs draw the same boxes; only the id prefix differs.
// Covering test: test/screens-assets.test.ts.
import type { AssetCat } from '../../../../core/model/assets';

/** Props of `ExtraFields`. */
export interface ExtraFieldsProps {
  fields: AssetCat['fields'];
  values: Record<string, string>;
  /** Prefix of the element ids (`ae-x-`, `ve-x-`). */
  idPrefix: string;
  onChange: (values: Record<string, string>) => void;
}

/** One row of text boxes; nothing when the category has no fields. */
export function ExtraFields({ fields, values, idPrefix, onChange }: ExtraFieldsProps) {
  if (!fields.length) return null;
  return (
    <div className="field-row">
      {fields.map((x) => (
        <div className="field" key={x.id}>
          <label className="field__label" htmlFor={idPrefix + x.id}>
            {x.name}
          </label>
          <input
            id={idPrefix + x.id}
            className="ui-input"
            value={values[x.id] || ''}
            onChange={(e) => onChange({ ...values, [x.id]: e.target.value })}
          />
        </div>
      ))}
    </div>
  );
}

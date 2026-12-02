// Small helpers of the register forms.
// Purpose: `numOr` (a typed number, or nothing), `assetName` and the kinds of holders the dialogs offer.
// Does NOT: hold state or write anything.
// Owner layer: renderer/features/asset-edit. Why: ported from main (screens/assets.ts and vehicles.ts, #346–#348).
// Covering test: test/screens-assets.test.ts.
import type { Asset } from '../../../../core/model/assets';

/** A number typed by hand («48.210,5»): nothing when it is empty or not a number ≥ 0. */
export function numOr(v: string): number | undefined {
  const n = Number(String(v).replace(/\./g, '').replace(',', '.'));
  return String(v).trim() !== '' && Number.isFinite(n) && n >= 0 ? n : undefined;
}

/** Type and number of a record, for titles and messages. */
export const assetName = (a: Pick<Asset, 'type' | 'no'>): string => [a.type, a.no].filter(Boolean).join(' ');

/** Who can hold an item. */
export const HOLDER_KINDS: [string, string][] = [
  ['soldier', 'Οπλίτης'],
  ['cadre', 'Στέλεχος'],
  ['unit', 'Άλλη μονάδα'],
  ['ext', 'Φυσικό πρόσωπο'],
  ['none', 'Κανείς (αχρέωτο)'],
];

/**
 * Turns the value event of `DateField` into a plain string for a `useState` setter.
 * (The first port of main passed the setter itself, so the state became the event object: fixed here.)
 */
export const onDate = (set: (v: string) => void) => (e: { target: { value: string } }) => set(e.target.value);
/**
 * Same as `onDate` for a date the dialog needs (the date of a change, of a fuel stop…): an empty value (the user cleared
 * the field) is ignored, so the old date stays and «Αποθήκευση» never gets an empty one.
 * @decision Michael 24/11: Οπλισμός / Οχήματα broke with «slice» when the setter got the event; every DateField reads `.target.value`.
 * @see test/date-field-onchange.test.ts
 */
export const onDateRequired = (set: (v: string) => void) => (e: { target: { value: string } }) =>
  e.target.value && set(e.target.value);

// Small helpers of the register forms.
// Purpose: `numOr` (a typed number, or nothing), `assetName` and the kinds of holders the dialogs offer.
// Does NOT: hold state or write anything.
// Owner layer: renderer/features/asset-edit. Why: ported from main (screens/assets.ts and vehicles.ts, #346–#348).
// Covering test: test/screens-assets.test.ts.
import { holderText, parseAccText } from '../../../../core/assets/assets';
import type { Asset } from '../../../../core/model/assets';
import type { Settings } from '../../../../core/model/settings';
import { sideShown, sidesOf } from '../../../shared/lib/functions';

/** A number typed by hand («48.210,5»): nothing when it is empty or not a number ≥ 0. */
export function numOr(v: string): number | undefined {
  const n = Number(String(v).replace(/\./g, '').replace(',', '.'));
  return String(v).trim() !== '' && Number.isFinite(n) && n >= 0 ? n : undefined;
}

/** Type and number of a record, for titles and messages. */
export const assetName = (a: Pick<Asset, 'type' | 'no'>): string => [a.type, a.no].filter(Boolean).join(' ');

/**
 * The usual accessories of a record as a list with a quantity: the list `accs` when it exists, else the old text `acc`
 * read as well as free text allows («2 γεμιστήρες, λόγχη»). The Excel keeps writing the text, so it stays the same.
 */
export const accsOf = (a: Pick<Asset, 'accs' | 'acc'>): { name: string; qty: number }[] =>
  a.accs?.length ? a.accs.map((x) => ({ name: x.name, qty: x.qty || 1 })) : parseAccText(a.acc);

/** Who can hold an item. «Κανείς (αχρέωτο)» is first: all the choices show at once (P-242 c). */
export const HOLDER_KINDS: [string, string][] = [
  ['none', 'Κανείς (αχρέωτο)'],
  ['soldier', 'Οπλίτης'],
  ['cadre', 'Στέλεχος'],
  ['unit', 'Άλλη μονάδα'],
  ['ext', 'Φυσικό πρόσωπο'],
];

/**
 * The choices of who holds or drives: no soldier or cadre member when that side is closed. The one already picked
 * stays, so a stored holder is never lost.
 */
export const openKinds = <T extends string>(kinds: [T, string][], st: Pick<Settings, 'hide'>, picked: string) =>
  kinds.filter(
    ([v]) => v === picked || !((v === 'soldier' && !sideShown(st, 'p')) || (v === 'cadre' && !sideShown(st, 'c'))),
  );

/** `holderText` with the mark «(στέλεχος)» only when the unit shows both soldiers and cadre. */
export function holderSaid(
  s: Parameters<typeof holderText>[0] & { settings: Pick<Settings, 'hide'> },
  h: Parameters<typeof holderText>[1],
): string {
  const t = holderText(s, h);
  return sidesOf(s.settings) === 'all' ? t : t.replace(/ \(στέλεχος\)$/, '');
}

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

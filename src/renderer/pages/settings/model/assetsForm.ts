// The form of «Ρυθμίσεις › Μητρώο οπλισμού»: categories, place words and the warning days, as typed text.
// Purpose: `CatForm` and the conversions between it and `AssetCat` (`catToForm`, `formToCat`), `cfgToForm`, and `lines`
//   (a text box with one item per line → a clean list).
// Does NOT: read the store, save or draw (useAssetsCard.ts and ui/sections/AssetsCard.tsx do).
// Owner layer: renderer/pages/settings. Why: ported from main (screens/assetsSet.ts, #346–#348). A field keeps its id
//   when you rename nothing, so the values already written in the records stay with it.
// Covering test: test/settings-assets-form.test.ts.
import { assetCfgOf } from '../../../../core/assets/assets';
import type { AssetCat, PlaceWord } from '../../../../core/model/assets';
import type { Settings } from '../../../../core/model/settings';

/** One category as typed: numbers and lists are text until they are saved. */
export interface CatForm {
  id: string;
  name: string;
  kind: AssetCat['kind'];
  every: string;
  types: string;
  fields: string;
  everyKm: string;
  hours: boolean;
  /** Field name → id, so that renaming nothing keeps the id of a field. */
  fieldIds: Record<string, string>;
}

/** The whole form. */
export interface AssetsForm {
  cats: CatForm[];
  places: PlaceWord[];
  warn: string;
}

/** The kinds a category can have, with the words of the menu. */
export const CAT_KINDS: [AssetCat['kind'], string][] = [
  ['weapon', 'Όπλα'],
  ['material', 'Υλικό'],
  ['vehicle', 'Οχήματα (οθόνη «Οχήματα»)'],
];

/** A category as a form. */
export const catToForm = (c: AssetCat): CatForm => ({
  id: c.id,
  name: c.name,
  kind: c.kind,
  every: c.every ? String(c.every) : '',
  types: c.types.join('\n'),
  fields: c.fields.map((x) => x.name).join('\n'),
  everyKm: c.everyKm ? String(c.everyKm) : '',
  hours: !!c.hours,
  fieldIds: Object.fromEntries(c.fields.map((x) => [x.name, x.id])),
});

/** @returns the non-empty lines of a text, spaces cut to one, without doubles (upper or lower case does not matter) */
export function lines(text: string): string[] {
  const out: string[] = [];
  for (const line of text.split('\n')) {
    const v = line.replace(/\s+/g, ' ').trim();
    if (v && !out.some((x) => x.toLowerCase() === v.toLowerCase())) out.push(v);
  }
  return out;
}

/** The fields of a category: an old name keeps its id, a new name gets the first free `f<n>`. */
function fieldsOf(f: CatForm): AssetCat['fields'] {
  const used = new Set<string>();
  return lines(f.fields).map((name) => {
    let id = f.fieldIds[name];
    if (!id || used.has(id)) {
      let n = 1;
      while (used.has('f' + n) || Object.values(f.fieldIds).includes('f' + n)) n++;
      id = 'f' + n;
    }
    used.add(id);
    return { id, name };
  });
}

/** The category to save. `everyKm` and `hours` only exist for vehicles. */
export function formToCat(f: CatForm): AssetCat {
  const every = Math.floor(Number(String(f.every).replace(',', '.')));
  const c: AssetCat = { id: f.id, name: f.name.trim(), kind: f.kind, types: lines(f.types), fields: fieldsOf(f) };
  const km = Math.floor(Number(String(f.everyKm).replace(/\./g, '').replace(',', '.')));
  if (every > 0) c.every = every;
  if (f.kind === 'vehicle') {
    if (km > 0) c.everyKm = km;
    if (f.hours) c.hours = true;
  }
  return c;
}

/** The form of the saved setting (or of the defaults when nothing is saved). */
export function cfgToForm(settings: Pick<Settings, 'assets' | 'lists'> | undefined): AssetsForm {
  const c = assetCfgOf(settings);
  return { cats: c.cats.map(catToForm), places: c.places.map((p) => ({ ...p })), warn: String(c.warnDays) };
}

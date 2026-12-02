// The form of «Ρυθμίσεις › Οπλισμός και υλικό»: categories, place words and the warning days, as the screen edits them.
// Purpose: `CatForm` and the conversions between it and `AssetCat` (`catToForm`, `formToCat`), `cfgToForm`, and `uniq`
//   (a list of names → a clean list). Types, accessories and fields are lists; numbers are text until they are saved.
// Does NOT: read the store, save or draw (useAssetsCard.ts, useCatLists.ts and ui/sections/* do).
// Owner layer: renderer/pages/settings. Why: ported from main (screens/assetsSet.ts, #346–#348, #381). A field keeps its
//   id when you rename it, so the values already written in the records stay with it.
// Covering test: test/settings-assets-form.test.ts.
import { ASSET_WARN_DAYS, assetCfgOf, cleanAccs, DEFAULT_PLACES, defaultCats } from '../../../../core/assets/assets';
import type { AssetCat, PlaceWord } from '../../../../core/model/assets';
import type { Settings } from '../../../../core/model/settings';
import { normGreek } from '../../../../core/lib/text';

/** One usual accessory as typed: the quantity is text (empty = 1). */
export interface AccForm {
  name: string;
  qty: string;
}

/** One category as edited. */
export interface CatForm {
  id: string;
  name: string;
  kind: AssetCat['kind'];
  every: string;
  types: string[];
  accs: AccForm[];
  fields: { id: string; name: string }[];
  everyKm: string;
  hours: boolean;
}

/** The whole form. */
export interface AssetsForm {
  cats: CatForm[];
  places: PlaceWord[];
  warn: string;
}

/** The kinds a category can have, with the words of the lists. */
export const CAT_KINDS: [AssetCat['kind'], string][] = [
  ['weapon', 'Όπλα'],
  ['material', 'Υλικό'],
  ['vehicle', 'Οχήματα'],
];

/** @returns a text with its spaces cut to one */
export const clean = (v: string): string => v.replace(/\s+/g, ' ').trim();

/** A category as a form. */
export const catToForm = (c: AssetCat): CatForm => ({
  id: c.id,
  name: c.name,
  kind: c.kind,
  every: c.every ? String(c.every) : '',
  types: [...c.types],
  accs: (c.accs || []).map((x) => ({ name: x.name, qty: x.qty && x.qty > 1 ? String(x.qty) : '' })),
  fields: c.fields.map((x) => ({ ...x })),
  everyKm: c.everyKm ? String(c.everyKm) : '',
  hours: !!c.hours,
});

/** @returns the non-empty names, spaces cut to one, without doubles (upper or lower case and accents do not matter) */
export function uniq(names: string[]): string[] {
  const out: string[] = [];
  for (const x of names.map(clean)) if (x && !out.some((y) => normGreek(y) === normGreek(x))) out.push(x);
  return out;
}

/** The first free field id `f<n>` of a category. */
export function newFieldId(c: Pick<CatForm, 'fields'>): string {
  let n = 1;
  while (c.fields.some((y) => y.id === 'f' + n)) n++;
  return 'f' + n;
}

/** The category to save. `everyKm` and `hours` only exist for vehicles; `accs` only when there are some. */
export function formToCat(f: CatForm): AssetCat {
  const every = Math.floor(Number(String(f.every).replace(',', '.')));
  const c: AssetCat = {
    id: f.id,
    name: f.name.trim(),
    kind: f.kind,
    types: uniq(f.types),
    fields: f.fields.filter((x) => clean(x.name)).map((x) => ({ id: x.id, name: clean(x.name) })),
  };
  const accs = cleanAccs(f.accs.map((x) => ({ name: x.name, qty: Number(x.qty) })));
  if (accs.length) c.accs = accs;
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

/** The form of the defaults of the app (the button «Επαναφορά προεπιλογών»). */
export function defaultsForm(lists: Settings['lists']): AssetsForm {
  return {
    cats: defaultCats(lists).map(catToForm),
    places: DEFAULT_PLACES.map((p) => ({ ...p })),
    warn: String(ASSET_WARN_DAYS),
  };
}

/** The setting to save: the place words in capitals, the warning days as a whole number. */
export function formToCfg(f: AssetsForm) {
  return {
    cats: f.cats.map(formToCat),
    places: f.places.map((p) => ({
      word: p.word.trim().toUpperCase(),
      means: p.means,
      ...(p.note?.trim() ? { note: p.note.trim() } : {}),
    })),
    warnDays: Math.floor(Number(f.warn)),
  };
}

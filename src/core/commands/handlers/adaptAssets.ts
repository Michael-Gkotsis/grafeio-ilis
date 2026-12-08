// What «Δημιουργία» adds to the register of weapons and material for the weapons file of another unit.
//
// Purpose: `addPlaceWord` (a new place word), `addAssetCat` (a new category) and `addAssetType` (a new type in a category), for
//   the handler of the command `adaptTpl`. Each returns the new state and the text for the history, or null when it exists already.
// Does NOT: read the weapons file or decide the mapping (core/excel-in/weaponUnit*.ts) or write the records.
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: ported from main (#373, `adaptTpl` in commands.ts); split from adaptTpl.ts for the size limit of rule 6.
// Covering test: test/weapon-unit.test.ts.
import { assetCfgOf, newAssetCatId } from '../../assets/assets';
import type { TplCreate } from '../../excel-in/tplMap';
import type { AssetCat } from '../../model/assets';
import type { AppState } from '../../model/state';
import { itemKey } from '../../people/ranks';
import { WT_CAT } from '../../weapons/weaponInfo';

/** The result of one creation: the new state and the text of the history. */
export interface Made {
  state: AppState;
  made: string;
}

/** The categories as the settings hold them now (a copy); with none saved, the defaults without the ones made from the weapon types. */
function catsOf(s: AppState): AssetCat[] {
  const have = s.settings.assets?.cats?.length
    ? s.settings.assets.cats
    : assetCfgOf(s.settings).cats.filter((x) => !x.id.startsWith(WT_CAT));
  return have.map((x) => ({ ...x }));
}
const withCats = (s: AppState, cats: AssetCat[]): AppState => ({
  ...s,
  settings: { ...s.settings, assets: { ...(s.settings.assets || {}), cats } },
});

/** Adds the place word of a «Δημιουργία»; a word that exists already is skipped. */
export function addPlaceWord(s: AppState, m: Extract<TplCreate, { k: 'placeWord' }>, name: string): Made | null {
  const cfg = assetCfgOf(s.settings);
  if (cfg.places.some((x) => itemKey(x.word) === itemKey(name))) return null;
  const places = [...cfg.places, { word: name, means: m.means }];
  return {
    state: { ...s, settings: { ...s.settings, assets: { ...(s.settings.assets || {}), places } } },
    made: 'λέξη θέσης «' + name + '»',
  };
}

/** Adds the category of a «Δημιουργία»; one with the same name is skipped. */
export function addAssetCat(s: AppState, m: Extract<TplCreate, { k: 'assetCat' }>, name: string): Made | null {
  const cats = catsOf(s);
  if (cats.some((x) => itemKey(x.name) === itemKey(name))) return null;
  cats.push({ id: newAssetCatId(cats), name, kind: m.kind, types: [], fields: [] });
  return { state: withCats(s, cats), made: 'κατηγορία «' + name + '»' };
}

/** Adds the type of a «Δημιουργία» to its category (an id, or «new:name» of a category made in the same step); a type that exists is skipped. */
export function addAssetType(s: AppState, m: Extract<TplCreate, { k: 'assetType' }>, name: string): Made | null {
  const cats = catsOf(s);
  const c = cats.find(
    (x) => x.id === m.cat || (m.cat.startsWith('new:') && itemKey(x.name) === itemKey(m.cat.slice(4))),
  );
  if (!c || cats.some((x) => x.types.some((t) => itemKey(t) === itemKey(name)))) return null;
  c.types = [...c.types, name];
  return { state: withCats(s, cats), made: 'τύπος «' + name + '» στην κατηγορία «' + c.name + '»' };
}

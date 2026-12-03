// The register of weapons, material and vehicles: the types that are saved in the database and in the settings.
//
// Purpose: `Asset`, `AssetEvent`, `AssetCat`, `AssetCfg`, `PlaceWord`, `AssetHolder`.
// Does NOT: read or change the register (core/assets) or draw it (renderer/pages/weapons, renderer/pages/vehicles).
// Owner layer: core/model (no fs, no Electron, no React).
// Why: the kv keys «assets» and «assetLog» and `Settings.assets` are frozen data contracts (users upgrade in place).
// Covering tests: test/assets.test.ts, test/vehicles.test.ts.
import type { ISODate } from '../lib/dates';

/**
 * A category of the register. The categories, types, extra fields and place words are lists of the user
 * (Settings › Μητρώο οπλισμού και υλικού); the defaults are in core/assets/assets.ts (`assetCfgOf`).
 * every: maintenance every N months · everyKm: vehicles, and every N km · hours: vehicles that count engine hours
 * instead of kilometres (label «ώρ.»).
 */
export interface AssetCat {
  id: string;
  name: string;
  kind: 'weapon' | 'material' | 'vehicle';
  types: string[];
  fields: { id: string; name: string }[];
  /** The accessories the category usually has (`qty` = the default quantity); missing in old data. */
  accs?: { name: string; qty?: number }[];
  every?: number;
  everyKm?: number;
  hours?: boolean;
}
/** A word of the unit's own files that says where an item is (rack, box, duty, leave, guard, store). */
export interface PlaceWord {
  word: string;
  means: 'rack' | 'box' | 'duty' | 'leave' | 'guard' | 'store' | 'other';
  note?: string;
}
export interface AssetCfg {
  cats: AssetCat[];
  places: PlaceWord[];
  warnDays: number;
}
/** Who holds an item. A missing holder means «ΑΧΡΕΩΤΟ» (not charged to anyone). */
export type AssetHolder =
  | { k: 'person'; pid: number }
  | { k: 'cadre'; cid: string }
  | { k: 'unit'; name: string }
  | { k: 'ext'; name: string };
/**
 * One item of the register.
 * no: normalized as `normWeapon`/`weaponKey` do · fileWord: the place word as written in the unit's own file (for its
 * COUNTIF formulas) · maint: last and next maintenance, in months and in km · gone: the day it was removed for good
 * · plate/driver/km/kmOn: vehicles only (km read on day kmOn).
 */
export interface Asset {
  id: string;
  cat: string;
  type: string;
  no: string;
  qty?: number;
  holder?: AssetHolder;
  place?: string;
  rack?: string;
  wpos?: string;
  fileWord?: string;
  state: 'ok' | 'repair' | 'writeoff' | 'immobile';
  why?: string;
  warOnly?: boolean;
  maint?: { last?: ISODate; next?: ISODate; every?: number; lastKm?: number; nextKm?: number };
  extra?: Record<string, string>;
  /** The accessories as text: Excel writes from here; when `accs` exists it is written from that (`accsToText`). */
  acc?: string;
  /** The accessories as a list (a quantity per kind); missing in old data. */
  accs?: { name: string; qty: number }[];
  note?: string;
  plate?: string;
  driver?: { k: 'person'; pid: number } | { k: 'cadre'; cid: string };
  km?: number;
  kmOn?: ISODate;
  gone?: ISODate;
}
/** One line of the history of an item. */
export interface AssetEvent {
  id: string;
  aid: string;
  date: ISODate;
  what: 'maint' | 'assign' | 'repair' | 'back' | 'writeoff' | 'immobile' | 'fuel' | 'km' | 'note';
  text?: string;
  litres?: number;
  km?: number;
}

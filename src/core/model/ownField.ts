// The shape of an own field of the soldier and cadre cards (L3.8, type only).
//
// Purpose: `OwnField` = one «Δικό μου πεδίο» with all its values (kv «ownFields»).
// Does NOT: contain logic (core/people/ownFields.ts) or import anything, so `AppState` can name it with no import cycle.
// Owner layer: core/model (pure).
// Why: one entry per field, so a value change journals ONE row (the field) and two desks never write the same row.
// Covering test: test/levels-own-fields.test.ts.

/** The stored kind of a field. Never add one: an older reader drops a field with an unknown kind (new types are kind + `as`). */
export type OwnKind = 'text' | 'date' | 'yes' | 'list';
/** The tab of the card, when not «Στοιχεία»: «Διοικητικά» or «Προσωπικά». */
export type OwnTab = 'admin' | 'pers';
/** Whom a field is for: soldiers, cadre, or both. */
export type OwnWho = 'p' | 'c' | 'pc';

/**
 * One own field. `id` = 'f' + a random id. `desk` = the desk that made it (it alone changes it). `vals` keys are `p:<pid>` /
 * `c:<cid>`; the values are readable text, by type (core/people/ownTypes.ts): text up to 120, long up to 1000 with line breaks,
 * num «1,75», time «HH:MM», phone, date = ISODate, yes = '1' / '0' (a missing key is «not set», never «Όχι»), one = one of
 * `items`, many = items joined with «, ». A choice that later leaves the list keeps its value. `hidden` keeps every value.
 * `up`, `as`, `off`, `grow`, `was`, `ord`, `tab`, `inNew` and `warn` are optional: an older version ignores them.
 */
export interface OwnField {
  id: string;
  desk: string;
  name: string;
  kind: OwnKind;
  /** The id of this field in the office above; read it only through `fieldKey` (core/people/ownCommon.ts). */
  up?: string;
  /** The finer type on top of `kind`; read it only through `typeOf`. A later version's word is kept. */
  as?: string;
  items?: string[];
  /** Hidden choices: names that stay in `items`, so an older version still shows them. */
  off?: string[];
  /** false = who fills the card may not add choices; missing = may. */
  grow?: false;
  /** Old names of choices (`upperKey` → the name now); read it only through `choiceKey` (core/people/ownChoice.ts). */
  was?: Record<string, string>;
  who: OwnWho;
  /** The place in the order (`inOrder`); missing = the index in the stored list, which is never rearranged. */
  ord?: number;
  tab?: OwnTab;
  /** Also asked in the form of a NEW soldier or cadre member. */
  inNew?: true;
  /** A date field only: warn this many whole days before the day (0 = on the day); missing = no warning. */
  warn?: number;
  hidden?: true;
  /** Never stored: in a total, 2 or more offices have this field. */
  common?: true;
  /** Never stored: in a total, this office does not have the common field. */
  lacks?: true;
  vals: Record<string, string>;
}

// The shape of an own field of the soldier and cadre cards (L3.8, type only).
//
// Purpose: `OwnField` = one «Δικό μου πεδίο» with all its values (kv «ownFields»).
// Does NOT: contain logic (core/people/ownFields.ts) or import anything, so `AppState` can name it with no import cycle.
// Owner layer: core/model (pure).
// Why: one entry per field, so a value change journals ONE row (the field) and two desks never write the same row.
// Covering test: test/levels-own-fields.test.ts.

/** The kind of value a field holds. */
export type OwnKind = 'text' | 'date' | 'yes' | 'list';
/** Whom a field is for: soldiers, cadre, or both. */
export type OwnWho = 'p' | 'c' | 'pc';

/**
 * One own field. `id` = 'f' + a random id. `desk` = the desk that made it (it alone changes it). `vals` keys are `p:<pid>` /
 * `c:<cid>`; values: text (trimmed, at most 120 characters), date = ISODate, yes = '1' (a missing key is «not set», never «Όχι»),
 * list = one of `items` (an item that later leaves the list keeps its value). `hidden` keeps every value.
 */
export interface OwnField {
  id: string;
  desk: string;
  name: string;
  kind: OwnKind;
  items?: string[];
  who: OwnWho;
  hidden?: true;
  vals: Record<string, string>;
}

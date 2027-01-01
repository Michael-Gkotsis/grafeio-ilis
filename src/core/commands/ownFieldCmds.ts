// The shapes of the own-field commands (L3.8), part of the `Command` union in types.ts.
//
// Purpose: `OwnFieldCmd` = `saveOwnField` and `setOwnVals`.
// Does NOT: contain logic (handlers/ownFields.ts).
// Owner layer: core/commands (pure). Why: types.ts is at its size limit.
// Covering test: test/levels-own-fields.test.ts.
import type { OwnKind, OwnWho } from '../model/ownField';

/** The part of a field the user writes. `id` missing = a new field. `desk` = the desk of this PC (main checks it again). */
export interface OwnFieldDraft {
  id?: string;
  desk: string;
  name: string;
  kind: OwnKind;
  /** With `kind`, one of the pairs of core/people/ownTypes.ts. */
  as?: string;
  items?: string[];
  /** Hidden choices; missing = as they are. */
  off?: string[];
  /** false = who fills the card may not add choices; missing = as it is. */
  grow?: boolean;
  /** Old choice → new name: the values of every person follow. */
  renames?: Record<string, string>;
  who: OwnWho;
  hidden?: boolean;
}

/**
 * `saveOwnField`: add a field or change its name, type, choices, `who` or `hidden`; never deletes values; the type of a field
 * with a value changes only text → long and one → many. `setOwnVals`: the values of ONE person (`p:12` / `c:abc`) in many
 * fields at once, `null` clears one; `add` = new choices typed on the card (field id → names), put in the lists first.
 */
export type OwnFieldCmd =
  | { t: 'saveOwnField'; field: OwnFieldDraft }
  | { t: 'setOwnVals'; who: string; vals: Record<string, string | null>; add?: Record<string, string[]> };

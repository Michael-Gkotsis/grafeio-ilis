// The shapes of the own-field commands (L3.8), part of the `Command` union in types.ts.
//
// Purpose: `OwnFieldCmd` = `saveOwnField`, `moveOwnField`, `setOwnVals` and `setOwnMany`, and the own part of the commands
//   that make a person (`OwnNew`).
// Does NOT: contain logic (handlers/ownFields.ts).
// Owner layer: core/commands (pure). Why: types.ts is at its size limit.
// Covering test: test/levels-own-fields.test.ts.
import type { OwnKind, OwnTab, OwnWho } from '../model/ownField';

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
  /** The tab of the card; null = «Στοιχεία»; missing = as it is (a new field: «Στοιχεία»). */
  tab?: OwnTab | null;
  /** «Να φαίνεται και στο «Νέος στρατιώτης»»: missing = as it is, false = off. */
  inNew?: boolean;
  /** A date field: days of warning before the day; null = off; missing = as it is. Another type has none. */
  warn?: number | null;
  hidden?: boolean;
}

/**
 * Values of one person by field id (`null` clears), and the new choices typed for them (field id → names), put in the lists
 * first.
 */
export type OwnPut = {
  who: string;
  vals: Record<string, string | null>;
  add?: Record<string, string[]>;
};

/** The own values a command that makes a person carries: `addPerson`, each person of `addPeople`, a new `saveCadre`. */
export interface OwnNew {
  vals: Record<string, string>;
  add?: Record<string, string[]>;
}

/**
 * `saveOwnField`: add a field or change its name, type, choices, `who` or `hidden`; never deletes values; the type of a field
 * with a value changes only text → long and one → many. `moveOwnField`: one place up (-1) or down (1) among the fields that
 * are not hidden; only fields of `desk` change. `setOwnVals`: the values of ONE person (`p:12` / `c:abc`) in many
 * fields at once, `null` clears one; `add` = new choices typed on the card (field id → names), put in the lists first.
 * `setOwnMany`: the same for many people in one undo («Συμπλήρωση σε πίνακα»); `desk` = the desk of this PC.
 */
export type OwnFieldCmd =
  | { t: 'saveOwnField'; field: OwnFieldDraft }
  | { t: 'moveOwnField'; id: string; by: -1 | 1; desk: string }
  | ({ t: 'setOwnVals' } & OwnPut)
  | { t: 'setOwnMany'; rows: OwnPut[]; desk: string };

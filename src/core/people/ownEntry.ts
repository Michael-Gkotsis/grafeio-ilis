// Own fields typed or pasted as text (pure): the quick-add cells and the paste of «Συμπλήρωση σε πίνακα».
//
// Purpose: `readTyped` = one text read for the type of the field (`fromCell`, as an Excel cell), or the Greek reason it
//   cannot be.
// Does NOT: read fields or save anything.
// Owner layer: core/people (pure: no fs, no Electron, no React).
// Why: «ναι», 15/3/2027 or «Β, Γ» must mean the same in every place the user writes them.
// Covering test: test/own-fields-many.test.ts.
import type { OwnField } from '../model/ownField';
import { fromCell } from './ownExcel';
import { storedVal, valueProblem } from './ownValues';

/** The value to keep ('' = empty text) with the choices it adds to the list, or why the text cannot be read. */
export type TypedRead = { v: string; add?: string[]; error?: undefined } | { error: string; v?: undefined };

/** Reads typed text for the type of the field. */
export function readTyped(f: OwnField, text: string): TypedRead {
  const r = fromCell(f, text);
  if (!r.bad) return r.add ? { v: r.v, add: r.add } : { v: r.v };
  return { error: valueProblem(f, storedVal(f, text)) || 'Δεν διαβάζεται' };
}

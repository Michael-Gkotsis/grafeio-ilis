// Types of the document headers the sergeant designs in Ρυθμίσεις › Επικεφαλίδες εγγράφων.
//
// Purpose: `HeadAl`, `HeadItem`, `HeadZones`, `DocHead`, `HeadUse`.
// Does NOT: hold the rules of the headers (core/forms/docHead.ts) or lay them out (core/forms/headLayout.ts).
// Owner layer: core/model (no fs, no Electron, no React).
// Why: Settings holds `heads` and `headUse`; the types live below both so that settings.ts does not import a feature
//   module (no import cycle).
// Covering test: test/doc-head.test.ts.

/** Alignment of one item in its box: left, centre, right. */
export type HeadAl = 'l' | 'c' | 'r';
/**
 * One item of a header box.
 * - text: `sz` in points (empty = the size of «Γράμματα Excel»).
 * - img: `id` = sha1 of the file in eikones/ (empty = not chosen yet); `h` in centimetres; `side` = next to the text.
 * - date: the place and date of each document.
 * - gap: one empty row.
 */
export type HeadItem =
  | { k: 'text'; t: string; sz?: number; b?: boolean; u?: boolean; i?: boolean; al?: HeadAl }
  | { k: 'img'; id: string; h: number; al?: HeadAl; side?: boolean; gray?: boolean }
  | { k: 'date' }
  | { k: 'gap' };
/** The three boxes: left, middle, right. */
export type HeadZones = [HeadItem[], HeadItem[], HeadItem[]];
/** A header with a name. */
export interface DocHead {
  id: string;
  name: string;
  z: HeadZones;
}
/** Per document: the headers it may use (`on`) and its default (`def`). */
export type HeadUse = { on: string[]; def: string };

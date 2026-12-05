// The items of the back page of the ΗΚΑΙ a template map cell may name (step 5c).
//
// Purpose: `BACK_SECS` (the sections of the day's changes), `BACK_ONES` (the single items), their types and the two
//   checks `isBackItem` / `isBackSec`.
// Does NOT: know what a map cell is, or anything else about the back page (cellMapBack.ts does and re-exports this
//   file, so importers use that path).
// Owner layer: core/excel-in (pure). Imports nothing.
// Why: the type of a map cell (cellMapTypes.ts) names `BackItem`, and cellMapBack.ts works on map cells: with the names
//   here, below both, there is no import cycle.
// Covering test: test/cell-map-back.test.ts.

/** The sections of the day's changes, in the order of the back page. */
export const BACK_SECS = ['enroll', 'delete', 'leaves', 'punish', 'requests', 'misc'] as const;
/** The single items of the back page. `lyN` / `dyN` = the Λ/Υ / Δ/Υ with no «Λ/Υ:» word in front. */
export const BACK_ONES = [
  'off',
  'ly',
  'lyN',
  'dy',
  'dyN',
  'night',
  'day24',
  'vType',
  'vProv',
  'vKin',
  'vMaint',
  'vDmg',
  'accT',
  'accP',
  'accM',
] as const;
/** One of `BACK_SECS`. */
export type BackSec = (typeof BACK_SECS)[number];
/** One of `BACK_ONES`. */
export type BackOne = (typeof BACK_ONES)[number];
/** Anything a `back` cell may name. */
export type BackItem = BackSec | BackOne;
/** Every item, sections first. */
export const BACK_ITEMS: readonly BackItem[] = [...BACK_SECS, ...BACK_ONES];
/** True for an item a `back` cell may name. */
export const isBackItem = (value: unknown): value is BackItem => (BACK_ITEMS as readonly unknown[]).includes(value);
/** True for a section of the day's changes. */
export const isBackSec = (value: unknown): value is BackSec => (BACK_SECS as readonly unknown[]).includes(value);

// The stored shape of a template map («Χάρτης προτύπου») inside the settings.
//
// Purpose: the type of `settings.cellMaps` as it sits in the database: one map per template file of another unit, with one
//   slot per cell the app fills.
// Does NOT: check or read a map (core/excel-in/cellMap.ts does, and gives the checked `CellMap`), and does not know the
//   counting rules: `row` and `col` are kept as they were saved and are checked when they are read.
// Owner layer: core/model (types only; no imports from the rule folders, so the settings type stays free of cycles).
// Why: users upgrade in place (CLAUDE.md rule 3): a map saved by a newer version must stay in the settings untouched,
//   so the stored shape is loose and only the reader decides whether a map can be used. Same data as `main`.
// Covering test: test/cell-map.test.ts.
import type { Phase } from './duty';

/** One cell of a stored map. `ref` is an A1 reference; `sheet` only when the cell is on another sheet than the map's. */
export type StoredSlot = { ref: string; sheet?: string } & (
  | { t: 'count'; row: unknown; col: unknown; zero?: boolean }
  | { t: 'seat'; k: string; part: string; parts?: unknown; fmt?: unknown; init?: unknown }
  | { t: 'text'; text: string; k?: unknown; hf?: unknown; hs?: unknown; hn?: unknown }
  | { t: 'list'; state: string; i: number; part: string; parts?: unknown; fmt?: unknown; init?: unknown }
  | { t: 'back'; item: string; i: number }
);

/**
 * A stored template map. `hash` is the sha1 of the template file the map was made for; `done` is true when the user
 * answered for every cell. `phase` is set for a services form (each phase has other seats). `skip` holds the seats the
 * user said are not on this form: the export does not warn about them. `keep` holds the cells with an old text the user left as they are (the reader drops a key it cannot read). `ops` holds the row changes of the form (kept as
 * saved; core/excel-in/cellMap.ts checks them). `heads` holds the headings of an ΗΚΑΙ form the user answered (kept as
 * saved; the reader drops one it cannot read). `kind` 'outs' = the Εξοδούχοι file of the unit (step 5b). `grow` holds
 * the name lists that take new rows at the export (step 5; kept as saved, the reader drops one it cannot read).
 * @decision Michael 4/12: the app keeps what goes into every cell of a form of another unit.
 */
export interface StoredCellMap {
  id: string;
  kind: 'hkai' | 'services' | 'outs';
  phase?: Phase;
  name: string;
  sheet: string;
  hash: string;
  done: boolean;
  slots: StoredSlot[];
  skip?: string[];
  skipSeen?: string[];
  keep?: unknown[];
  ops?: unknown[];
  heads?: unknown[];
  grow?: unknown[];
  copies?: unknown[];
  /** P-178: the ΔΝ may be in two lists (read as `true` only). */
  dnBoth?: unknown;
  /** P-213: the unit texts of the settings when the map was saved (the reader drops what it cannot read). */
  seen?: unknown;
}

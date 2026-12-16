// The result shapes of the IPC contract that other contract files share: `CmdResult`, `Fail` and `TplStop`.
//
// Purpose: a low module that `types.ts` and `tpl.ts` both import, so the contract files form no import cycle.
// Does NOT: define any channel or any other type (types.ts re-exports these).
// Owner layer: shared/ipc (architecture).
// Why: `tpl.ts` needs `CmdResult` and `Fail`, and `types.ts` needs `tpl.ts` (Api extends TplApi).
// Covering test: test/ipc-contract.test.ts, test/architecture.test.ts.
import type { AppState, AuditEntry } from '../../core/model/state';
import type { FormKind } from '../../core/model/bindings';

// After every action main sends only the changed parts of the state (changes) and the new audit rows (newAudit); the
// whole audit only when an old row changed (undo). A year of state is over 400 KB: it must not travel on every click.
export type CmdResult =
  | { ok: true; changes: Partial<AppState>; newAudit: AuditEntry[]; audit?: AuditEntry[]; text: string; proposeTo?: ProposeTo }
  | { ok: false; error: string; proposeTo?: ProposeTo };
/**
 * L3.4: the desk that owns what a command tried to change. A refused command (or one cut with «Δεν άλλαξαν: …») carries it, so the
 * screen can offer «Στείλε ως πρόταση…». Only with more than one desk, and only when ONE desk owns every area left out.
 */
export interface ProposeTo {
  id: string;
  name: string;
}
/**
 * The services file of the unit was not filled (its map is not finished, a row change cannot be done, or the app does
 * not know the form): the screen shows a button that opens «Χάρτης…» of `form`. `file` is the name of the unit's file.
 * `missing` (P-224): the unit's file is not on this PC and the app has no kept copy of it: no map to open, only
 * «Βγάλ' το με το έντυπο της εφαρμογής» and the way to pick the file again in Ρυθμίσεις › Αρχεία Excel.
 */
export interface TplStop {
  form: FormKind;
  file: string;
  missing?: true;
  /** PR 2.15: the only reason to open the map is the old cells of the form: the button says «Δες τα». */
  see?: true;
  /**
   * PB.2b: a πυροβολαρχία with no Excel of its own. ΗΚΑΠ has no form of the app, so there is no map to open and no
   * «Βγάλ' το με το έντυπο της εφαρμογής»: the screen offers «Οδηγός ΗΚΑΠ…» (step 1) only. `file` is empty.
   */
  ownOnly?: true;
}

/**
 * A path the unit's setup points to that is not on this PC (P-224): a form file of the unit, or an output folder whose
 * drive or parent is missing. `path` is as saved.
 */
export interface LostPath {
  what: 'form' | 'dir';
  path: string;
}
/**
 * A paper that could not be written because its folder is not there (P-173): the screen offers «Ξαναδοκίμασε» and
 * «Γράψε σε άλλο φάκελο…» (this time only). `usb` = the folder looks like a stick.
 */
export interface DirStop {
  dir: string;
  usb: boolean;
}
/** A failed call: the Greek text to show, `locked` when the file is open elsewhere, `tplStop` and `dirStop` as above. */
export type Fail = { ok: false; error: string; locked?: boolean; tplStop?: TplStop; dirStop?: DirStop };

// The office levels part of the IPC contract: the org file, invitations, packages and the read-only copies.
//
// Purpose: `OrgPatch`, `TakeLine`, `OrgRowLine` and `OrgApi` (part of `Api`).
// Does NOT: read or write any file (src/main/features/org does) or decide the screen texts (PR 1.3).
// Owner layer: shared/ipc (architecture).
// Why: kept out of types.ts, which is at its size limit. Every method answers `{ ok: true, ... } | Fail`; a method
//   that opens a dialog answers `null` when the user closes it.
// Covering test: test/levels-ipc.test.ts, test/ipc-contract.test.ts.
import type { ISODate } from '../dates';
import type { AppState } from '../domain';
import type { AsmClash, ChildOffice, Desk, DeskArea, NextPack, Office, PoolOffice, OfficeRow, OrgFile, OrgLevel, TakeFacts, RoundState } from '../../core/org';
import type { PartDiff } from '../../core/org/commonDiff';
import type { Sig } from '../sigs';
import type { Command } from '../commands';
import type { Fail } from './results';
import type { AnalysisApi } from './analysis';
import type { TableviewApi } from './tableview';

/** What the user may change in the org file. Every field is optional; `folder: ''` removes the shared folder. */
export interface OrgPatch {
  level?: OrgLevel;
  /** L5.2, additive: the tier (10…60); main stores it with the `level` it is written as. Wins over `level`. */
  tier?: number;
  name?: string;
  remindDays?: number;
  folder?: string;
  /** Additive: send up by itself into the shared folder; false removes it. */
  autoSend?: boolean;
}

/** One change of the list of desks (L3.1a): a new name, the areas of a desk, or taking it away. Only the main desk may do it. */
export type DeskOp =
  | { op: 'rename'; id: string; name: string }
  | { op: 'areas'; id: string; areas: DeskArea[] }
  | { op: 'remove'; id: string };

/** One desk in the answer of `orgDeskState` (L3.3b). `waiting` = rows not yet confirmed by the other side; times are local 'YYYY-MM-DDTHH:MM:SS'. */
export interface DeskStateRow {
  id: string;
  name: string;
  areas: DeskArea[];
  self: boolean;
  lastIn?: string;
  lastOut?: string;
  waiting: number;
  needFull: boolean;
  /** Its last file had no `caps` mark: an older app, which still keeps its own value when two desks change one record. */
  old?: true;
  /** The data check: the time of the file that showed the same data, or the areas that differ (`stuck` = even after a full database). */
  same?: string;
  differ?: string[];
  stuck?: true;
}

/** The answer of `orgDeskSync`: one line for each desk file read, whether a desk needs a full database, and the org file after the round. */
export interface DeskSyncDone {
  ok: true;
  lines: string[];
  needFull?: boolean;
  org: OrgFile;
}

/** The first answer of `orgDeskOpen`: what the invitation holds and how many soldiers this PC has now (they are replaced; a copy is kept). */
export interface DeskOpenPlan {
  ok: true;
  office: Office;
  desk: Desk;
  peopleHere: number;
}

/** The place a package goes to or comes from: a file the user picks, the USB folder, or the shared folder. */
export type PackPlace = 'file' | 'usb' | 'folder';

/** What happened to one package file. `new` = the copy was replaced, `old` = the copy we have is newer or the same. */
export interface TakeLine {
  file: string;
  status: 'new' | 'old' | 'refused';
  /** A Greek sentence for the screen. */
  text: string;
  /** L2.8, additive: what the file was and its numbers; the screen writes the words of `lineWords` from it. */
  facts?: TakeFacts;
}

/** One office below whose common settings differ from ours. */
export interface OfficeDiff {
  id: string;
  parts: PartDiff[];
}

/** One office below this one for a day: its numbers (null = no copy yet) and whether its package is late. */
export interface OrgRowLine {
  office: ChildOffice;
  row: OfficeRow | null;
  last?: ChildOffice['last'];
  fresh: { ok: true } | { ok: false; late: number };
  /** L5.4, additive: only on a line with offices below it: its own numbers (`row` is then the sum over its subtree). */
  own?: OfficeRow | null;
  /** L5.4, additive: the offices one step below (same shape, recursive). */
  sub?: OrgRowLine[];
  /** Additive: the line of the own office (first, only in the total). No package, never late, not an office below. */
  self?: true;
}

// L25.4: the analysis call rides with the office-level calls (types.ts is at its 400 lines)
export interface OrgApi extends AnalysisApi, TableviewApi {
  /**
   * Turns the guard of the bridge on or off (Office levels PR 1.4). While it is on, every method that is not on the allow-list
   * of `shared/ipc/guard.ts` answers at once, in the shape it returns, and never reaches main. Local to the bridge (no channel):
   * the flag is private to the preload and starts off, so a reload of the window starts clean.
   */
  guard(on: boolean): void;
  /**
   * Sets the page zoom of THIS window (PE.3; 1 = 100%). Local to the bridge (no channel, `webFrame.setZoomFactor` in the preload):
   * the print window and other windows are never zoomed. The browser mock sets the CSS `zoom` of the root instead.
   */
  setZoom(factor: number): void;
  /** The org file (a company with no children when `data/org.json` does not exist). */
  orgRead(): Promise<{ ok: true; org: OrgFile } | Fail>;
  /** Changes level, name, reminder days or shared folder; writes `data/org.json`. */
  orgSet(patch: OrgPatch): Promise<{ ok: true; org: OrgFile } | Fail>;
  /** Opens a folder dialog and saves the choice as the shared folder. Cancel = `ok` with the org file unchanged. */
  orgPickFolder(): Promise<{ ok: true; org: OrgFile } | Fail>;
  /** The higher office makes an invitation for a new office below it (a save dialog). `null` = closed. */
  orgInvite(name: string, level: OrgLevel, tier?: number): Promise<{ ok: true; org: OrgFile; file: string } | Fail | null>;
  /** The lower office opens an invitation file (an open dialog). `null` = closed. */
  orgOpenInvite(): Promise<{ ok: true; org: OrgFile } | Fail | null>;
  /** Writes a package for the office above. `file` = a save dialog (`null` = closed). */
  /** `asExcel` (L6.2, additive): the same package inside a readable .xlsx for an office with no app; missing = a `.gil`. */
  orgSend(place: PackPlace, asExcel?: boolean): Promise<{ ok: true; file: string } | Fail | null>;
  /** L6.3: adds an office below that has NO app (a name only; level = the next one down, no invitation file). */
  orgAddNoApp(name: string): Promise<{ ok: true; org: OrgFile } | Fail>;
  /**
   * L6.3: makes the Excel form of an office with no app for the days `from`…`until` (at most 62) and saves it with a dialog
   * (shown in its folder). `null` = the dialog was closed.
   */
  orgFormMake(childId: string, from: ISODate, until: ISODate, list?: boolean): Promise<{ ok: true; file: string; bytes: number } | Fail | null>;
  /** Reads the packages addressed to this office from the place. `null` = a dialog was closed. */
  orgTake(place: PackPlace): Promise<{ ok: true; lines: TakeLine[]; org: OrgFile } | Fail | null>;
  /**
   * L2.7: writes the newest answer for the office below `childId` (where its copy stands; a unit says it after it took a package) into the USB
   * folder (`usb`) or a folder the user picks (`file`). The shared folder gets its answers by itself. `null` = a dialog was closed.
   */
  orgAnswer(childId: string, place: 'usb' | 'file'): Promise<{ ok: true; file: string } | Fail | null>;
  /**
   * L2.8: what the next `orgSend` will write: a full package with the reason, or the changes (count, since when, size in KB).
   * `null` = no office above. Read only: it opens the journal of the flushed file in the worker, like `orgSend`.
   */
  orgNext(): Promise<{ ok: true; next: NextPack | null } | Fail>;
  /**
   * L3.5a: the office above makes an ORDER for the office below `childId`: `cmd` is tried on the unit's copy of it (nothing is written there),
   * then kept in the unit's own database and sent down in the next answer. `text` = what the command would do there. Refused when the
   * copy cannot take the command or it changes nothing. `why` = a reason the office below will see.
   */
  orgOrder(childId: string, cmd: Command, why?: string, move?: string): Promise<{ ok: true; text: string } | Fail>;
  /** The common settings sent before that now differ in a copy (read only; compared in the worker). */
  orgCommon(): Promise<{ ok: true; diffs: OfficeDiff[] } | Fail>;
  /** «Άφησέ το έτσι»: hides these differences of `childId` (`marks` by part) until one of the two values changes. */
  orgCommonLeave(childId: string, marks: Record<string, string>): Promise<{ ok: true; org: OrgFile } | Fail>;
  /** The state of the copy of one office below (read only). */
  orgMirror(id: string): Promise<{ ok: true; state: AppState } | Fail>;
  /** L3.6: every ΑΣΜ that is in the strength of two offices below, on a day. Reads the copies only. */
  orgClashes(date: ISODate): Promise<{ ok: true; clashes: AsmClash[] } | Fail>;
  /** L4.2: the pools of the offices below (their soldiers and duties, from the copies); `[]` in a company. `at` = the day they were cut for. */
  orgPool(): Promise<{ ok: true; pools: PoolOffice[]; at: ISODate | '' } | Fail>;
  /** One line per office below, for a day. */
  orgRows(date: ISODate, root?: string): Promise<{ ok: true; rows: OrgRowLine[] } | Fail>;
  /**
   * The paper «ΣΥΓΚΕΝΤΡΩΤΙΚΗ ΔΥΝΑΜΗ» for a day: a new Excel with the numbers of the offices below, opened when written. `print` = the print preview of the file, not Excel. The warnings
   * say which office has numbers of an older day. `sigs`, `headId`: signatures and header for this time only.
   */
  exportUnitSum(date: ISODate, print?: boolean, sigs?: Sig[], headId?: string): Promise<{ ok: true; file: string; warnings: string[] } | (Fail & { locked?: boolean })>;
  /**
   * The «Δυναμολόγιο» of each office below, from its copy: the same book the office makes, one new Excel for each id in `ids` (in order). The output folder opens once.
   * An office with no copy or with an error adds a warning and the others go on; with no file at all the result is a failure.
   */
  exportRosterEach(date: ISODate, ids: string[]): Promise<{ ok: true; files: string[]; warnings: string[] } | Fail>;
  /**
   * L3.1a: the main desk makes the invitation of a new desk (a save dialog): the file `.gid` holds the full database once. `null` = closed.
   * The new desk owns `areas` (they move from their owner); the org file comes back with it.
   */
  orgDeskInvite(name: string, areas: DeskArea[]): Promise<{ ok: true; org: OrgFile; desk: Desk; file: string } | Fail | null>;
  /**
   * L3.1a: opens an invitation of a desk on a PC that starts new. First call (an open dialog): the plan, nothing is changed. Second call with
   * `confirm: true`: a copy of the current database is kept, the database of the invitation takes its place, org.json is written and the app
   * restarts (`done`). `null` = the dialog was closed.
   */
  orgDeskOpen(confirm?: boolean): Promise<DeskOpenPlan | { ok: true; done: true } | Fail | null>;
  /** L3.1a: renames a desk, gives it other areas, or removes it (its areas go back to the main desk). Main desk only. */
  orgDeskSet(op: DeskOp): Promise<{ ok: true; org: OrgFile } | Fail>;
  /**
   * L3.3b: one round of the desk exchange: reads the files of the other desks in `place` (the shared folder, or a USB the user picks:
   * the folder `Γραφείο Λοχία - Ανταλλαγή` on it), applies, and writes the own file. `null` = the USB dialog was closed.
   */
  orgDeskSync(place: 'folder' | 'usb'): Promise<DeskSyncDone | Fail | null>;
  /** L3.3b: every desk of the office with its last times, rows waiting and whether it needs a full database. */
  orgDeskState(): Promise<{ ok: true; desks: DeskStateRow[] } | Fail>;
  /** L3.3b: a desk that is not the main one takes the full database the main desk wrote for it, then the app restarts (`done`). `null` = the dialog was closed. */
  /** What this PC remembers about the rounds of the shared folder (last good time, errors). */
  orgRoundState(): Promise<{ ok: true; state: RoundState } | Fail>;
  orgDeskFullOpen(): Promise<{ ok: true; done: true } | Fail | null>;
  /** One state that joins this office and all copies, for the collective lists. */
  orgMerged(root?: string): Promise<{ ok: true; state: AppState } | Fail>;
}

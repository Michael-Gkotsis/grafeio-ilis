// The locked drawing of the camp («Στρατόπεδο») in the IPC contract.
//
// Purpose: `CampApi` (part of `Api`) and its answers.
// Does NOT: hold logic (src/main/features/camp does).
// Owner layer: shared/ipc (architecture).
// Why: kept out of types.ts, which is at its size limit.
// Covering test: test/ipc-contract.test.ts, test/camp-file.test.ts.
import type { HereService, LinkMatch } from '../../core/camp/moveLinks';
import type { CampPlan } from '../../core/camp/types';
import type { Fail } from './results';

/** `none` = no file yet; `locked` = a file and no code given; `open` = the drawing is in main's memory. */
export type CampState = 'none' | 'locked' | 'open';

/** The drawing as main holds it, after a create, open or save. */
export type CampPlans = { ok: true; plans: CampPlan[] } | Fail;

/** What the chosen file holds: counts and the names of its services, never the drawing. */
export interface CampPeek {
  ok: true;
  sketches: number;
  places: number;
  matches: LinkMatch[];
  /** The state of the drawing of this office: it says what the import does. */
  here: CampState;
}

export interface CampApi {
  /** `plans` only when `open`. */
  campState(): Promise<{ ok: true; state: CampState; plans?: CampPlan[] } | Fail>;
  /** Only when there is no file: writes an empty drawing with this code and leaves it open. */
  campCreate(code: string): Promise<CampPlans>;
  /** After 5 wrong codes in a row each next try waits 30 seconds. */
  campOpen(code: string): Promise<CampPlans>;
  campLock(): Promise<{ ok: true } | Fail>;
  /** Only when open. Answers what was saved, after the reader of the core cleaned it. */
  campSave(plans: CampPlan[]): Promise<CampPlans>;
  /** Checks `old` against the file. The state (open or locked) stays. */
  campChangeCode(old: string, next: string): Promise<{ ok: true } | Fail>;
  /** The file gets a dated name (`file`) and stays; the state is `none`. */
  campForget(): Promise<{ ok: true; file?: string } | Fail>;
  /** Only when open: writes a locked copy where the user says. Null = the dialog was closed. */
  campExport(): Promise<{ ok: true } | Fail | null>;
  /** The user chooses a file; `name` = its name without the folder. Null = the dialog was closed. */
  campPick(): Promise<{ ok: true; name: string } | Fail | null>;
  /** Opens the chosen file with its code. A wrong code counts as in `campOpen`. */
  campPeek(code: string, services: HereService[]): Promise<CampPeek | Fail>;
  /** `answers`: `LinkMatch.key` → the id of a service here, or null for none. */
  campImport(answers: Record<string, string | null>): Promise<CampPlans>;
  /** Forgets the chosen file. */
  campDrop(): Promise<{ ok: true } | Fail>;
}

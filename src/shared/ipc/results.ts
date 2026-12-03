// The two result shapes of the IPC contract that other contract files share: `CmdResult` and `Fail`.
//
// Purpose: a low module that `types.ts` and `tpl.ts` both import, so the contract files form no import cycle.
// Does NOT: define any channel or any other type (types.ts re-exports these two).
// Owner layer: shared/ipc (architecture).
// Why: `tpl.ts` needs `CmdResult` and `Fail`, and `types.ts` needs `tpl.ts` (Api extends TplApi).
// Covering test: test/ipc-contract.test.ts, test/architecture.test.ts.
import type { AppState, AuditEntry } from '../../core/model/state';

// After every action main sends only the changed parts of the state (changes) and the new audit rows (newAudit); the
// whole audit only when an old row changed (undo). A year of state is over 400 KB: it must not travel on every click.
export type CmdResult =
  | { ok: true; changes: Partial<AppState>; newAudit: AuditEntry[]; audit?: AuditEntry[]; text: string }
  | { ok: false; error: string };
/** A failed call: the Greek text to show, and `locked` when the file is open elsewhere. */
export type Fail = { ok: false; error: string; locked?: boolean };

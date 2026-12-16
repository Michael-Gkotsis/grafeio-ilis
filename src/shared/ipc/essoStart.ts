// The request that starts a new ΕΣΣΟ (`essoStart`).
// Purpose: the `EssoStart` type: what the wizard «Νέα ΕΣΣΟ…» sends. Does NOT: hold channel names or logic (contract.ts).
// Owner layer: shared, type-only (zero runtime cost). Why: moved out of types.ts (PB.4b) so that file stays under 400 lines.
// Covering test: test/ipc-contract.test.ts, test/pb4b-esso-start.test.ts.
import type { ImportRow } from '../../core/model/importRow';
import type { Settings } from '../../core/model/settings';
import type { Esso } from '../esso';

// roster: preview token of the new Δυναμολόγιο; newDir: own folder (else newRoot\<name>); unit: kind, header, title unit
export interface EssoStart {
  esso: Esso;
  archiveRoot: string;
  newDir?: string;
  roster?: string;
  rosterName?: string; // file name of the new empty Δυναμολόγιο (optional)
  stay?: number[]; // ids of the soldiers who stay with all their data (step «Ποιοι μένουν;»)
  // PB.4b (additive; an older main ignores them; main checks them all):
  rows?: ImportRow[]; // the men typed in «Γράψε τους γρήγορα» (used only without `roster`)
  rooms?: Record<string, number>; // the room of a new man (key = his row index in the file or the table → room)
  beds?: Record<string, number>; // the bed limits (room → beds); `{}` = none; missing = the settings stay
  unit?: Pick<Settings, 'unitKind' | 'unit' | 'unitName'>;
}

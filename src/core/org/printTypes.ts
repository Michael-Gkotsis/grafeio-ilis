// The shapes of a data fingerprint and of the check of a copy against it.
//
// Purpose: `DataPrint` (dataPrint.ts), `OfficeCheck` (officeData.ts). Does NOT: hold any rule.
// Owner layer: core/org. Why: `types.ts` needs them, and the rules that fill them reach the state types, which need `types.ts`.
import type { AreaId } from './journalAreas';

/** The fingerprint at journal position `n`. `h` = the whole, `a` = one for each area, `keys` = the covered list. */
export interface DataPrint {
  v: number;
  n: number;
  h: string;
  keys: string;
  a: Partial<Record<AreaId, string>>;
}

/** `at` = the time of the package; `mark` = the sender's fingerprint, which a relayed full copy carries further up. */
export interface OfficeCheck {
  state: 'same' | 'differ' | 'stuck';
  at: string;
  areas?: AreaId[];
  mark?: DataPrint;
}

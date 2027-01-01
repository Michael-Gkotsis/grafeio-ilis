// Who may take the rows of a paper from the offices below.
//
// Purpose: `manyOffices(org)` and `useManyOffices()`: only an office with offices below, on the main desk.
// Does NOT: read the copies or count (main does).
// Owner layer: renderer/shared/model. Why: one rule for «Έντυπα» and «Αναλύσεις»; a page may not import a page.
// Covering test: test/rec-offices-screen.test.ts.
import { isMainDesk, type OrgFile } from '../../../core/org';
import { useOrg } from './org';

/** True when the office has offices below and this PC holds their copies. */
export const manyOffices = (org: OrgFile | null | undefined): boolean =>
  !!org && isMainDesk(org) && org.children.length > 0;

/** `manyOffices` of the office of this PC. */
export const useManyOffices = (): boolean => manyOffices(useOrg().org);

// The one line about the office above, for step 2.
//
// Purpose: `aboveName` (the name of the office above, «Κανένα», or «Γραφείο χωρίς όνομα»).
// Does NOT: read the file or change it. Same words as `aboveText` of the card «Επίπεδο γραφείου».
// Owner layer: renderer/features/first-start. Why: PB.1a; a feature may not import a page.
// Covering test: test/pb1-first-start.test.ts.
import type { OrgFile } from '../../../../core/org';

/** The name of the parent office, «Γραφείο χωρίς όνομα» when it has none, «Κανένα» without a parent. */
export const aboveName = (org: OrgFile): string => org.parent?.name || (org.parent ? 'Γραφείο χωρίς όνομα' : 'Κανένα');

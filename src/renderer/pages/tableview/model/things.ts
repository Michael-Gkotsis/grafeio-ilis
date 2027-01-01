// The other things a row can be («Κάτι άλλο»).
//
// Purpose: `offeredThings`, of renderer/shared/lib (Έντυπα offer the same things).
// Does NOT: hold rules of its own.
// Owner layer: renderer/pages/tableview.
// Why: the files of this page import it from here.
// Covering test: test/tableview-things-screen.test.ts.
export { offeredThings } from '../../../shared/lib/thingsOffered';

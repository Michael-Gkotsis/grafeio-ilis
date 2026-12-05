// The remarks of an out: moved to core.
//
// Purpose: re-exports `outsNote` for the two formats of the Εξοδούχοι (outs.ts, outsAllSheet.ts).
// Does NOT: hold code. The text is made in core/outs/outsNote.ts.
// Owner layer: main (architecture), `shared/forms`.
// Why: a name list of the template map (core/excel-in/cellMapLists.ts, step 5) writes the same remark, and core cannot
//   import main; the importers in this folder keep their path.
// Covering test: test/outs-fmt.test.ts, test/outs-consumers.test.ts and test/weekend.test.ts.
export { outsNote } from '../../../core/outs/outsNote';

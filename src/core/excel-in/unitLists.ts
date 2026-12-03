// The lists of ANOTHER unit (unit templates, phase 3b): one entry point for the four files that hold them.
// Purpose: re-exports `listCommon.ts` (shared helpers, planTitle), `listSvc.ts` (service list), `listOuts.ts` (outs and leaves),
//   `listHeads.ts` (column headings, hidden blocks)
//   and `listRooms.ts` (people in rooms).
// Does NOT: hold any code of its own.
// Owner layer: core/excel-in (pure: no fs, no Electron, no React).
// Why: ported from main (src/shared/unitLists.ts, #371, 439 lines); split for the size limit of rule 6, the import path stays one.
// Covering test: test/unit-lists.test.ts.
export * from './listCommon';
export * from './listSvc';
export * from './listOuts';
export * from './listRooms';
export * from './listHeads';
export * from './listSvcPosts';

// Public API of the header pictures: the store on disk and the reader for the writers.
//
// Purpose: re-exports store.ts and load.ts.
// Does NOT: hold code.
// Owner layer: main (architecture), `shared/images`.
// Why: one entry point per slice, as the target layout in CLAUDE.md asks.
// Covering test: test/eikones.test.ts.
export * from './store';
export * from './load';
export * from './missing';

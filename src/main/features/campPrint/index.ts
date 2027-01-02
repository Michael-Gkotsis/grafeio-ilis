// Public API of the campPrint feature: the IPC of «Εκτύπωση…» of the camp.
//
// Purpose: what boot imports.
// Does NOT: hold code.
// Owner layer: main (architecture), `features/campPrint`.
// Why: one entry point per slice.
// Covering test: test/architecture.test.ts.
export { registerCampPrintIpc } from './ipc';

// Public API of the card feature: the IPC of «Εξαγωγή ατομικής καρτέλας».
//
// Purpose: what boot imports.
// Does NOT: hold code.
// Owner layer: main (architecture), `features/card`.
// Why: one entry point per slice.
// Covering test: test/architecture.test.ts.
export { registerCardIpc } from './ipc';

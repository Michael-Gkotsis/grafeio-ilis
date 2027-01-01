// Public API of the armoryPrint feature: the IPC of «Εκτύπωση…» of the weapons room.
//
// Purpose: what boot imports.
// Does NOT: hold code.
// Owner layer: main (architecture), `features/armoryPrint`.
// Why: one entry point per slice.
// Covering test: test/architecture.test.ts.
export { registerArmoryPrintIpc } from './ipc';

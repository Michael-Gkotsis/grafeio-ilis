// Public API of the roomPrint feature: the IPC of «Εκτύπωση…» of the θάλαμοι.
//
// Purpose: what boot imports.
// Does NOT: hold code.
// Owner layer: main (architecture), `features/roomPrint`.
// Why: one entry point per slice.
// Covering test: test/architecture.test.ts.
export { registerRoomPrintIpc } from './ipc';

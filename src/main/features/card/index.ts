// Public API of the card feature: the IPC of «Εξαγωγή ατομικής καρτέλας», and the ways out of a made paper.
//
// Purpose: what boot and features/roomPrint import.
// Does NOT: hold code.
// Owner layer: main (architecture), `features/card`.
// Why: one entry point per slice.
// Covering test: test/architecture.test.ts.
export { registerCardIpc } from './ipc';
export { paperOut, type Paper } from './out';

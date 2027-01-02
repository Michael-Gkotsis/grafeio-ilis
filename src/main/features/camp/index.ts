// Public API of the camp feature: the IPC of the locked drawing and its part in the copies.
//
// Purpose: what boot, diag and backups import.
// Does NOT: hold code.
// Owner layer: main (architecture), `features/camp`.
// Why: one entry point per slice.
// Covering test: test/architecture.test.ts.
export { bringCamp, copyCamp } from './copies';
export { registerCampIpc } from './ipc';
export type { CampService } from './service';

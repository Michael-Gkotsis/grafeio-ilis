// Public API of the images feature: what the boot may import.
//
// Purpose: re-exports the IPC registration of the header pictures.
// Does NOT: hold code.
// Owner layer: main (architecture), `features/images`.
// Why: one entry point per slice, as the target layout in CLAUDE.md asks.
// Covering test: test/architecture.test.ts (layers, no cycle).
export { registerImagesIpc } from './ipc';

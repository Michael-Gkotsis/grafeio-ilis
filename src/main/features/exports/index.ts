// Public API of the exports feature: what main.ts and the other areas of main may import.
//
// Purpose: re-exports the form/Excel export service (`made`, `produce`, `X`, `excel`, the made-forms list, the form
//   lookups, `onPrintPreview`) and the IPC registrations.
// Does NOT: hold code; other files import this feature only through this index.
// Owner layer: main (architecture), `features/exports`.
// Why: one entry point per slice, as the target layout in CLAUDE.md asks.
// Covering test: test/architecture.test.ts (layers, no cycle).
export { X, excel, made, mapName, produce, type MadeArg } from './build';
export {
  MissingTplError,
  OwnOnlyError,
  formBinding,
  formDir,
  formDirChecked,
  formOf,
  formTpl,
  mapButton,
  mapOpenOf,
  templates,
  tplStopOf,
} from './forms';
export { lastDay, markPrinted, readOuts, regenForms, writeOuts } from './outs';
export { onPrintPreview, printPreview } from './service';
export { writePaper } from './paperWrite';
export { registerExportsIpc, registerHdIpc, registerImerIpc } from './ipc';
export { registerAssetsIpc } from './assetsIpc';
export { registerDutyTotalsIpc } from './dutyTotalsIpc';
export { lostPaths } from './lostPaths';

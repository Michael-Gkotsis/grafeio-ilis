// Public API of the window «Εκτύπωση…» (`shared/ui/print`).
//
// Purpose: one import path for the print windows of the θάλαμοι and of the weapons room.
// Does NOT: get re-exported from shared/ui/index.ts, so that only the lazy windows carry it and its CSS.
// Owner layer: renderer/shared/ui/print. Covering test: test/room-print-window.test.ts.
export { PrintTick, PrintTicks } from './PrintTicks';
export { PrintWindow, type PrintWindowProps } from './PrintWindow';

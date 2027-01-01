// Public API of the room-print feature: «Εκτύπωση…» of the θάλαμοι.
//
// Purpose: the button the θάλαμοι page imports. The window itself is loaded on demand, so it is not exported.
// Does NOT: hold code.
// Owner layer: renderer/features/room-print.
// Why: one entry point per slice.
// Covering test: test/architecture.test.ts.
export type { DrawPlan } from './model/types';
export { RoomPrintButton } from './ui/RoomPrintButton';

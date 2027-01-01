// Public API of the armory-print feature: «Εκτύπωση…» of the weapons room.
//
// Purpose: what the weapons page imports. The window itself is loaded on demand.
// Does NOT: hold code.
// Owner layer: renderer/features/armory-print.
// Covering test: test/architecture.test.ts.
export type { DrawRoom, PrintStart } from './model/types';
export { ArmoryPrint } from './ui/ArmoryPrint';

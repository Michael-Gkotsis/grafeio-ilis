// Public API of the mapping feature «Αντιστοίχιση…» of the weapons file of another unit.
//
// Purpose: re-exports `WeaponMapDialog` (opened from Μητρώο) and `WeaponMapBody` (renders without a dialog, for tests).
// Does NOT: hold code.
// Owner layer: renderer/features/weapon-map.
// Why: one entry point per slice (CLAUDE.md).
// Covering test: test/architecture.test.ts (layers), test/weapon-unit.test.ts.
export { WeaponMapDialog, type WeaponMapDialogProps } from './ui/WeaponMapDialog';
export { WeaponMapBody, type BodyProps } from './ui/WeaponMapBody';
export type { BookIn, Step } from './model/weaponNow';

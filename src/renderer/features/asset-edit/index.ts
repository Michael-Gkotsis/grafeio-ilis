// Public API of the slice «asset-edit»: the dialogs that change the register of weapons, material and vehicles.
// Purpose: one import point for the pages «Όπλα» (tab «Μητρώο») and «Οχήματα».
// Does NOT: show a list or a card (the pages do).
// Owner layer: renderer/features/asset-edit.
// Covering test: test/screens-assets.test.ts.
export { AssetEditDialog } from './ui/AssetEditDialog';
export { AssignDialog } from './ui/AssignDialog';
export { MaintDialog, StateDialog, type OneRowProps, type RowDialogProps, type StateMode } from './ui/MaintDialog';
export { DriverDialog, FuelDialog, KmDialog, VehicleMaintDialog, VehicleStateDialog } from './ui/VehicleDialogs';
export {
  AccPicker,
  Sec,
  Stepper,
  TypeField,
  type AccItem,
  type AccPickerProps,
  type TypeFieldProps,
} from './ui/FormParts';
export { VehicleEditDialog } from './ui/VehicleEditDialog';
export { accsOf, assetName, holderSaid, numOr } from './model/assetForm';
export { assetRef, useAssetDo, type AssetDo } from './model/useAssetDo';

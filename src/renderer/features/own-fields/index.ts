// Public API of features/own-fields: «Δικά μου πεδία» on the soldier and cadre cards (L3.8).
// Import from here only (the architecture test rejects deep imports from other layers).
export { OwnBlock, type OwnBlockProps } from './ui/OwnBlock';
export { useOwnMenu } from './ui/useOwnMenu';
export { OwnFieldsDialog, type OwnFieldsDialogProps } from './ui/OwnFieldsDialog';
export { OwnValsDialog, type OwnValsDialogProps } from './ui/OwnValsDialog';

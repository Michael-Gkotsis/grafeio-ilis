// Public API of features/first-start: the wizard «Πρώτο άνοιγμα» (PB.1a). Import from here only.
// The app layer loads `FirstStartDialog` on demand (app/FirstStartProvider.tsx); the rule «when it opens by itself» is in
// shared/model/firstStart.ts so it can run without loading this slice.
export { FirstStartDialog, type FirstStartDialogProps } from './ui/FirstStartDialog';
export { firstStartRow } from './model/rowText';

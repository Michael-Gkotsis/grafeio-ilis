// Public API of features/back-fix: the dialog that fixes when one person on leave or DN comes back.
// Import from here only (the architecture test rejects deep imports from other layers).
export { BackFixDialog, type BackFixDialogProps } from './ui/BackFixDialog';
export { recentExit, type RecentExit } from './model/recentExit';

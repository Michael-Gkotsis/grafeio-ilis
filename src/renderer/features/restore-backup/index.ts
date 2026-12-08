// Public API of features/restore-backup: the restore from a backup (question, plan, «Φέρε αντίγραφο…») and the note after it.
// Import from here only (the architecture test rejects deep imports from other layers).
export { RestoreDialog } from './ui/RestoreDialog';
export { RestoredNote } from './ui/RestoredNote';
export { useRestore, type RestoreModel } from './model/useRestore';
export { backupWhen, plainLabel, restoreQuestion, restoredNote, restoreSubtitle } from './model/restoreView';

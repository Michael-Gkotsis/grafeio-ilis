// Public API of features/duty-once: «Μετρά για 1», the question when a person gets 2 duties on one day and the 1/2
// switch on the person and cadre cards.
// Import from here only (the architecture test rejects deep imports from other layers).
export { DutyOnceDialog, type DutyOnceDialogProps } from './ui/DutyOnceDialog';
export { OnceToggle, type OnceToggleProps } from './ui/OnceToggle';
export { useDutyOnce, type DutyOnceAsk } from './model/useDutyOnce';

// Public API of features/fill-rooms: the auto-fill of «Υπηρεσίες» from some rooms only, for the next fill.
// Import from here only (the architecture test rejects deep imports from other layers).
export { RoomsDialog, type RoomsDialogProps } from './ui/RoomsDialog';
export { useFillRooms } from './model/useFillRooms';

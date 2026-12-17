// Public API of pages/unit-today: the collective «Σήμερα · Όλη η Μονάδα» (shown by the shell in the scope «Όλη η Μονάδα»).
// Import from here only (the architecture test rejects deep imports from other layers).
export { PickOffice } from './ui/PickOffice';
export { UnitToday } from './ui/UnitToday';
export {
  lateNote,
  lateOffices,
  officeColumn,
  seeWord,
  shownRows,
  subTitle,
  subUnitRows,
  tooManyText,
  unitRows,
  unitTitle,
  unitTotal,
  type ShownRow,
  type UnitRow,
} from './model/view';

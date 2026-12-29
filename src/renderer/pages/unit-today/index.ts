// Public API of pages/unit-today: the collective «Σήμερα» of a total (shown by the shell in the scope «Όλη η Μονάδα»).
// Import from here only (the architecture test rejects deep imports from other layers).
export { PickOffice } from './ui/PickOffice';
export { UnitToday } from './ui/UnitToday';
export {
  closedOffices,
  HEADS,
  lateNote,
  lateOffices,
  markOf,
  noSplitNames,
  noSplitNote,
  officesBelow,
  packsText,
  seeWord,
  splitTotal,
  STRENGTH,
  tableTitle,
  todayCells,
  todayMarks,
  todayTotal,
} from './model/view';

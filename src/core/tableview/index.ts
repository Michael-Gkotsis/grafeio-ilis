// The public API of the table engine of the page «Αναλύσεις».
//
// Purpose: what the main process, the worker, the browser mock and the screen may use.
// Does NOT: hold logic.
// Owner layer: core/tableview (pure).
export type * from './types';
export type { ColDef, DayVal } from './colDef';
export { catalogueOf, colById, colTexts, withAbsent } from './catalogue';
export { AHEAD_TEXT, clockLine, hkHourLine, PERIOD_LINE, type ScreenRef } from './columnsMeta';
export { endDec, fmtCell, fmtDate, fmtDay, fmtDayName, fmtNum, NONE } from './fmt';
export { mergeAnswers, mergeWho, NO_APP_NOTE, type OfficePart, type SumsDay } from './merge';
export { officeDef } from './officeDef';
export { optionsOf, type Option } from './options';
export { MAX_RANGE, periodOf, resolvePeriod } from './period';
export { testsOf } from './filter';
export { MAX_COLS, readDef } from './readDef';
export { READY_VIEWS, readyViews, type ReadyView } from './ready';
export { runTable, textsOf } from './run';
export {
  fitsRow,
  START_COLS,
  thingCol,
  thingCols,
  thingCount,
  thingOfId,
  THINGS,
  type ThingWords,
} from './things/catalogue';
export { isThingDef, NO_VALUE, thingOptions, type ThingDef } from './things/run';
export { sayOf, type SayPart, type Sentence } from './say';
export { NO_OWN_LIST, whoList } from './who';
export * from './own';

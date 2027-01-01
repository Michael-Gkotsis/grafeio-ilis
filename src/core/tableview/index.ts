// The public API of the table engine of the page «Αναλύσεις».
//
// Purpose: what the main process, the worker, the browser mock and the screen may use.
// Does NOT: hold logic.
// Owner layer: core/tableview (pure).
export type * from './types';
export {
  BACK_MAX,
  CMP_GROUPS,
  CMP_MAX,
  CMP_MAX_MEN,
  cmpCount,
  cmpMax,
  cmpWords,
  shortName,
  DIFF_HEAD,
  MAN_COL,
  MEN_STAY,
  PICKED_STAY,
  picksMen,
  staysHome,
  comparedDef,
  joinPeriods,
  orderOffices,
  periodSpans,
  readCompare,
  spanDef,
  withDiff,
  type Comparison,
  type CompareKind,
  type CmpPeriod,
  type Span,
} from './compare';
export { knownGroup } from './groups';
export { groupFields, groupWords, isOwnKey, lineIds, ownKeyOf, READY_GROUPS, renamedDef } from './ownGroups';
export { canCompare } from './compare';
export { countLine, countWhy, fitsCount, notText } from './count';
export type { ColDef, DayVal } from './colDef';
export { catalogueOf, colById, colTexts, withAbsent } from './catalogue';
export { AHEAD_TEXT, clockLine, hkHourLine, PERIOD_LINE, type ScreenRef } from './columnsMeta';
export { diffText, endDec, fmtCell, fmtDate, fmtDay, fmtDayName, fmtNum, NONE } from './fmt';
export { mergeAnswers, mergeWho, NO_APP_NOTE, type OfficePart, type SumsDay } from './merge';
export { officeDef } from './officeDef';
export { nounOf, officesUnder, onlyLabel, treeAnswers } from './tree';
export { optionsOf, type Option } from './options';
export { MAX_RANGE, periodOf, resolvePeriod } from './period';
export { bucketDays, bucketsOf, type Bucket, type TimeStep } from './time';
export { dayDefOf, foldSteps } from './steps';
export { countsOverTime, joinBuckets, MAX_BUCKETS, splitPlan, sumsOver, thingSplits } from './split';
export { testsOf } from './filter';
export { MAX_COLS, readDef } from './readDef';
export { MAX_VALUES } from './readFilter';
export { decimalsOf, runTable, textsOf } from './run';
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
export { NO_OWN_LIST, periodTitle, periodWho, whoList } from './who';
export * from './own';
export * from './ownrow';
export * from './percent';

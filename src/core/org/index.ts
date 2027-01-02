// Public API of the office levels core (Phase 1, pure).
export * from './autoSend';
export type { AnsweredMark, BelowOffice, TreeOffice, ChangeSeq, ChildOffice, Desk, DeskArea, Invite, Office, OrgFile, OrgLevel, PackMeta, Seq } from './types';
export { applyRows, sendPlan, takeFullPlan, takePlan, type ChangeRow, type FullWhy, type RowTarget, type SendPlan, type TakeWhat } from './changes';
export { addChild, childById, freshness, readInvite, readDesks, readOffice, readOrg, readPackMeta, readTree, readBelow, MAX_TREE } from './orgFile';
export { MAX_NAME, NAME_FIRST, nameProblem } from './nameRule';
export { hasTree, levelRefusal, tierRefusal } from './tree';
export { ALONE, ONLY_IT, allOf, ownRowLabel, isSub, mergeList, officeInTree, scopeList, subOf, subRoot, subtreeInOrder, subtreeRows, withCopy } from './scopeTree';
export {
  TIERS,
  articleAcc,
  articleCap,
  articleGen,
  articleOf,
  belowForms,
  belowTier,
  belowTiers,
  commonRow,
  eachNoun,
  isTier,
  levelOfTier,
  parentAcc,
  parentAt,
  sameTier,
  sumPaperWord,
  tierChoices,
  tierHelp,
  tierOf,
  tierRow,
  type Gender,
  type LowerForms,
  type Tier,
  type TierKey,
  type TierRow,
  type TierIn,
  type Tiered,
} from './tiers';
export { joinSlots } from './slots';
export { createJoin, type JoinOffice, type JoinOptions, mergeStates, remapPid } from './merge';
export { ownCounts } from './ownPart';
export { POOL_AHEAD, POOL_BACK, belowIndex, belowTargets, type PoolBelow, poolOf, poolWindow, stripBelow, withBelow, belowNames, withBelowNames, type PoolOffice } from './pool';
export { lateOffices, officeLabel, officeLabelOf, officeOfPid, poolDay, poolsLine, poolsSame, spreadCounts, spreadLine, type PoolLinePart, type SpreadCount } from './poolView';
export { officeRow, sumRows, type OfficeRow } from './sums';
export { unitSumStale, unitSumTable, unitSumWord, NO_DATA, type UnitSumLine, type UnitSumRow, type UnitSumTable } from './unitSum';
export { rootLines, subtreeOf, treeLines, type TreeLine } from './treeSums';
export { daySums } from './daySums';
export { eachWord, rosterEachName } from './rosterEach';
export { AREAS, AREA_OF_KV, AREA_OF_TABLE, type AreaId, type JournalTable, type KvAreaKey } from './journalAreas';
export { answerJson, answerOf, markAnswered, readAnswer, takeAnswer, waitingOf, type Answer, type AnswerMeta, type TakenAnswer, type Waiting } from './answers';
export { aboveWord, cardLine, nextNote, nextOf, sentCovered, waitCell, whyText, type NextIn, type NextPack, type NextWhy } from './next';
export { STOP_AFTER, errorLine, folderWords, goodOf, noteRound, readRoundState, roundTime, stopSub, stopTitle, stoppedOf, whyOf, type RoundKind, type RoundLog, type RoundState, type RoundWhy, type Stopped } from './roundState';
export { answerHint, lineWords, ordersWords, relayWords, type LineTone, type TakeFacts, type TakeKind } from './takeWords';
export { AREA_IDS, DESK_AREAS, MAIN_DESK, MAIN_DESK_NAME, MAX_DESKS, addDesk, desksOf, hasDesks, idBlockOf, isDeskArea, isMainDesk, mainOnly, ownedBy, ownerOf, removeDesk, renameDesk, selfDesk, setDeskAreas } from './desks';
export { KV_DESK, SETTINGS_DESK, TABLE_DESK, isFree, areasChanged, areasOfPatch, deskRefusal, droppedText, maskChange, ownerName, ownsAll, ownsArea, settingsKeysChanged, valueChanged, type DeskAreaOrAny, type Masked, type PatchAreas } from './deskMap';
export { SETTINGS_ROW, foldSettings, isFreeRow, isLocalRow, ownRowsSince, rowDeskArea, rowJournalArea } from './deskRows';
export { expandWhole, rowId, sameData, waitingIds, wholeIdOf, type Expanded } from './deskMerge';
export { CLASH_MAX, CLASH_VALUE_MAX, addClashes, readClashes, type DeskClash } from './deskClash';
export { DESK_ONLY, PRINT_RULE, canonical, comparePrints, coveredKeys, differWords, isAbsent, readPrint, type DataPrint } from './dataPrint';
export { judgeData, type DataState, type DataVerdict } from './deskData';
export { DESK_PACK_EXT, desksDiffer, olderCopy, packSeen, deskLimit, deskLine, deskTake, CAP_ONE, mainRowsFrom, mainTake, posText, pruneLimit, readDeskPack, readPos, type DeskGot, type DeskPack, type DeskPackMeta, type DeskRow, type DeskTake, type HeadLike, type MainTake } from './deskSync';
export { MAX_ORDERS_IN_ANSWER, NO_NEW_ORDER, ORDERS_DONE_KEPT, ordersDue, pendingFor, pendingOf, pruneDone, pruneOrders, readOrder, readOrders, readOrdersDone, tooBigOrder, type Order, type OrderDone } from './orders';
export { asmClashes, asmKey, clashLine, type AsmClash, type ClashOffice, type ClashRow } from './clashes';
export { DESK_POOL_EXT, DESK_POOL_V, deskPoolJson, deskPoolSig, readDeskPool, type DeskPool } from './deskPool';
export { NO_NEW_EXT, extRows, extSig, extText, extWindow, planExt, readExt, withExt, type ExtPayload, type ExtPlan, type ExtSeat } from './extSeats';
export { extToChild, extTree, splitExt, withExtDown, type ExtSplit } from './extTree';
export { BELOW_FIRST, MAX_SLOT, readSlots, slotOf, withSlots } from './slots';
export {
  acceptFrom,
  applyTree,
  belowAnswer,
  relayMode,
  relayPlan,
  treeOf,
  withAcks,
  type Queued,
  type RelayMode,
  type RelayWhat,
  type TreeApplied,
} from './relay';
export { FORM_DEFAULT_DAYS, FORM_MAX, formDayCount, formDefaultRange, formRangeProblem, planFormTake, problemsWords, type FormPlan } from './formTake';
export { formLayout, formMetaCells, readFormMeta, readFormRows, readSums, takeSums, FORM_AVAIL_COL, FORM_COLS, FORM_FILL_COLS, FORM_FIRST_ROW, FORM_V, XL_FORM_SHEET, type FormMeta, type SumsFile } from './xlForm';
export { LIST_COLS, LIST_FIRST_ROW, LIST_HINT, LIST_MAX, LIST_SHEET, LIST_STATES, listCheck, listWords, readListRows, readPeopleFile, stateWord, withList, type ListRead, type ListRow, type ListState, type PeopleFile } from './xlList';
export { listPeople, listState } from './listState';
export { nodeIds, officeFinder, officeNodes, type OfficeNode } from './officeNodes';
export { deskFrom, deskNoun, officeObject, officeSubject, officeWords, seeOffice, type OfficeWords } from './officeWord';
export { splitByOffice, totalRow, type OfficeSplit, type TotalLine } from './officeSplit';
export { judgeOffice, officeDataWords, readOfficeCheck, type OfficeCheck } from './officeData';

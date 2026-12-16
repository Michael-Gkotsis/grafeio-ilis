// Public API of the office levels core (Phase 1, pure).
export type { AnsweredMark, ChangeSeq, ChildOffice, Desk, DeskArea, Invite, Office, OrgFile, OrgLevel, PackMeta, Seq } from './types';
export { applyRows, sendPlan, takeFullPlan, takePlan, type ChangeRow, type FullWhy, type RowTarget, type SendPlan, type TakeWhat } from './changes';
export { addChild, childById, freshness, readInvite, readDesks, readOffice, readOrg, readPackMeta } from './orgFile';
export { MAX_NAME, NAME_FIRST, nameProblem } from './nameRule';
export { hasTree, levelRefusal } from './tree';
export { mergeStates, remapPid } from './merge';
export { officeRow, sumRows, type OfficeRow } from './sums';
export { unitSumStale, unitSumTable, unitSumWord, NO_DATA, type UnitSumLine, type UnitSumRow, type UnitSumTable } from './unitSum';
export { daySums } from './daySums';
export { eachWord, rosterEachName } from './rosterEach';
export { AREAS, AREA_OF_KV, AREA_OF_TABLE, type AreaId, type JournalTable, type KvAreaKey } from './journalAreas';
export { answerJson, answerOf, markAnswered, readAnswer, takeAnswer, waitingOf, type Answer, type AnswerMeta, type TakenAnswer, type Waiting } from './answers';
export { aboveWord, cardLine, nextNote, nextOf, sentCovered, waitCell, whyText, type NextIn, type NextPack, type NextWhy } from './next';
export { answerHint, lineWords, type LineTone, type TakeFacts, type TakeKind } from './takeWords';
export { AREA_IDS, DESK_AREAS, MAIN_DESK, MAIN_DESK_NAME, MAX_DESKS, addDesk, desksOf, hasDesks, isDeskArea, isMainDesk, mainOnly, ownedBy, ownerOf, removeDesk, renameDesk, selfDesk, setDeskAreas } from './desks';
export { KV_DESK, SETTINGS_DESK, TABLE_DESK, isFree, areasChanged, areasOfPatch, deskRefusal, droppedText, maskChange, ownerName, ownsAll, ownsArea, settingsKeysChanged, valueChanged, type DeskAreaOrAny, type Masked, type PatchAreas } from './deskMap';
export { SETTINGS_ROW, foldSettings, isFreeRow, isLocalRow, ownRowsSince, rowDeskArea, rowJournalArea } from './deskRows';
export { DESK_PACK_EXT, desksDiffer, olderCopy, packSeen, deskLimit, deskLine, deskTake, mainRowsFrom, mainTake, posText, pruneLimit, readDeskPack, readPos, type DeskGot, type DeskPack, type DeskPackMeta, type DeskRow, type DeskTake, type HeadLike, type MainTake } from './deskSync';

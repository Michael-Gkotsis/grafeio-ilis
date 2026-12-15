// Public API of the office levels core (Phase 1, pure).
export type { ChangeSeq, ChildOffice, Invite, Office, OrgFile, OrgLevel, PackMeta, Seq } from './types';
export { applyRows, sendPlan, takeFullPlan, takePlan, type ChangeRow, type FullWhy, type RowTarget, type SendPlan, type TakeWhat } from './changes';
export { addChild, childById, freshness, readInvite, readOrg, readPackMeta } from './orgFile';
export { MAX_NAME, NAME_FIRST, nameProblem } from './nameRule';
export { hasTree, levelRefusal } from './tree';
export { mergeStates, remapPid } from './merge';
export { officeRow, sumRows, type OfficeRow } from './sums';
export { unitSumStale, unitSumTable, unitSumWord, NO_DATA, type UnitSumLine, type UnitSumRow, type UnitSumTable } from './unitSum';
export { daySums } from './daySums';
export { eachWord, rosterEachName } from './rosterEach';
export { AREAS, AREA_OF_KV, AREA_OF_TABLE, type AreaId, type JournalTable, type KvAreaKey } from './journalAreas';
export { answerJson, answerOf, readAnswer, takeAnswer, type Answer, type AnswerMeta, type TakenAnswer } from './answers';

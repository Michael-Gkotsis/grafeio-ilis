// Public API of the office levels core (Phase 1, pure).
export type { ChildOffice, Invite, Office, OrgFile, OrgLevel, PackMeta } from './types';
export { addChild, childById, freshness, readInvite, readOrg, readPackMeta } from './orgFile';
export { MAX_NAME, NAME_FIRST, nameProblem } from './nameRule';
export { hasTree, levelRefusal } from './tree';
export { mergeStates, remapPid } from './merge';
export { officeRow, sumRows, type OfficeRow } from './sums';
export { daySums } from './daySums';

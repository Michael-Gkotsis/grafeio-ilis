// Public API of entities/leave-limit: the check of a leave in a window and the permission to go over a limit.
export { BLOCK_TAIL, gateOf, gateSays, keyFor, leftLine, lineTone, type Gate, type GateRow } from './model/gate';
export { overDraft, overOkOf, withOverOk, type OverOkDraft } from './model/overOk';
export { LeaveLines, type LeaveLinesProps } from './ui/LeaveLines';
export { OverOkDialog, type OverOkDialogProps } from './ui/OverOkDialog';
export { OverOkFields, type OverOkFieldsProps } from './ui/OverOkFields';

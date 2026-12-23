// Public API of entities/leave-limit: the leave kinds and free days of a window, the check of a leave and the permission to go over a limit.
export { BLOCK_TAIL, gateOf, gateSays, keyFor, leftLine, lineTone, type Gate, type GateRow } from './model/gate';
export { hasFreeDays, proposedFree, readyKinds, type ReadyKind } from './model/kinds';
export { FreeDaysField, type FreeDaysFieldProps } from './ui/FreeDaysField';
export { overDraft, overOkOf, withOverOk, type OverOkDraft } from './model/overOk';
export { LeaveLines, type LeaveLinesProps } from './ui/LeaveLines';
export { OverOkDialog, type OverOkDialogProps } from './ui/OverOkDialog';
export { OverOkFields, type OverOkFieldsProps } from './ui/OverOkFields';

// Public API of entities/status: status atoms that do not need a person.
// (The status chips `StatusBadge` and `cadreBadge` are in entities/person: the person picker needs them and FSD
// forbids one entity slice importing another.)
export { ChangePlanList, type ChangePlanListProps, type PlanFile } from './ui/ChangePlanList';
export { PreField, PreTimeSlot, type PreFieldProps, type PrePatch } from './ui/PreField';
export { OverlapPick, type OverlapOpt, type OverlapPickProps } from './ui/OverlapPick';
export { leaveTimesTxt, preHint, preOfDraft, preProblem, preText } from './model/pre';
export { daysRange, newOldOpts, type NewOld } from './model/overlap';
export { openDestNote, openPlanFiles } from './model/openWords';

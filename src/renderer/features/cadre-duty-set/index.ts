// Public API of features/cadre-duty-set: the settings of the cadre duties, now inside Στελέχη › Υπηρεσίες (PR 2.35).
// `CadreDutyCard` = the part «Όρια» (groups, services, limits, rest, carry), `GroupsBoard` = the part «Ομάδες».
export { CadreDutyCard } from './ui/CadreDutyCard';
export { GroupsBoard } from './ui/GroupsBoard';
export { boardOf, groupLimitText, multiText, type Board, type BoardGroup, type BoardMember } from './model/boardView';

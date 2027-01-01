// Public API of entities/own-field: the input of one own field, the editor of one condition, the rules of its draft and the group of a new person.
// Import from here only (the architecture test rejects deep imports from other layers).
export { RuleBadge, RuleEditor, type RuleEditorProps } from './ui/RuleEditor';
export { choiceList, isAsked, newRule, opsOf, toggleChoice } from './model/rule';
export { ValueInput, type ValueInputProps } from './ui/ValueInput';
export { useNewOwn, wideClass } from './ui/NewOwnFields';
export { useDeskNames } from './model/useDeskNames';
export { addChoice, changesOf, choicesOf, newFields, shownItems, withTyped } from './model/values';
export { NeedEditor, needWhy, type NeedEditorProps, type NeedWho } from './ui/NeedEditor';

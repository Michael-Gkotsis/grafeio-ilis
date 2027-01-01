// Public API of entities/own-field: the input of one own field, the rules of its draft and the group of a new person.
// Import from here only (the architecture test rejects deep imports from other layers).
export { ValueInput, type ValueInputProps } from './ui/ValueInput';
export { useNewOwn, wideClass } from './ui/NewOwnFields';
export { useDeskNames } from './model/useDeskNames';
export { addChoice, changesOf, choicesOf, newFields, shownItems, withTyped } from './model/values';

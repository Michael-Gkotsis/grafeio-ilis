// Public API of the widget «registry-kit»: the small pieces that the register screens of weapons, material and vehicles
// share (a button with a menu, the «?» window, ↑/↓ in the table).
// Import from here only (the architecture test rejects deep imports from other layers).
export { HelpPop, type HelpPopProps } from './ui/HelpPop';
export { MenuBtn, type MenuBtnProps, type MenuItem } from './ui/MenuBtn';
export { useArrowNav } from './model/useArrowNav';
export { TypeSplit, type SplitGroup, type SplitType, type TypeSplitProps } from './ui/TypeSplit';

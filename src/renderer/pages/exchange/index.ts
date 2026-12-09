// Public API of pages/exchange: the «Ανταλλαγή» screen (packages between the offices of a tree).
// Import from here only (the architecture test rejects deep imports from other layers).
export { ExchangeScreen } from './ui/ExchangeScreen';
export { exchangeLines, gotText, hasTree, type ExLine, type Got } from './model/view';

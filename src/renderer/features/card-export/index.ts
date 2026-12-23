// Public API of the card-export feature: the button of a person's card.
//
// Purpose: what the two cards import. The window itself is loaded on demand, so it is not exported.
// Does NOT: hold code.
// Owner layer: renderer/features/card-export.
// Why: one entry point per slice.
// Covering test: test/architecture.test.ts.
export { cardName } from './model/name';
export { CardExportButton } from './ui/CardExportButton';

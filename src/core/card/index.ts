// Public API of the personal card core.
//
// Purpose: what the window and main import.
// Does NOT: hold rules.
// Owner layer: core/card.
// Why: one import path.
// Covering test: test/person-card-core.test.ts.
export { CADRE_PRIVATE, SOLDIER_PRIVATE, cardDoc, cardMenu, defaultPick } from './build';
export type {
  CardBlock,
  CardCol,
  CardDoc,
  CardItem,
  CardMenu,
  CardMenuSection,
  CardPick,
  CardPrivate,
  CardRange,
  CardWho,
} from './types';

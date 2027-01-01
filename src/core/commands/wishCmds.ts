// The commands of the wishes for duties and of «Όχι μαζί».
//
// Purpose: the shapes of `saveWish`, `dropWish`, `saveApart`, `dropApart`.
// Does NOT: run anything (handlers/wishes.ts).
// Owner layer: core/commands (types only).
// Covering test: test/wishes-data.test.ts.
import type { Apart, Wish } from '../model/wish';

/** One of the four commands; a draft with no `id` adds, with an `id` changes that entry. */
export type WishCmd =
  | { t: 'saveWish'; wish: Omit<Wish, 'id'> & { id?: string } }
  | { t: 'dropWish'; id: string }
  | { t: 'saveApart'; apart: Omit<Apart, 'id'> & { id?: string } }
  | { t: 'dropApart'; id: string };

// The block of numbers that each desk of one office gives from.
//
// Purpose: `nextInBlock`, the next free number of one desk. Block n holds n x 100 000 + 1 … n x 100 000 + 99 999.
// Does NOT: know which desk has which block (core/org/desks.ts `idBlockOf`) or serve an office with no desks (its callers
//   count as before).
// Owner layer: core/lib (pure, no imports).
// Why: two desks add people before they exchange; «biggest + 1» on each gave two people the same number. All blocks stay
//   under 1 000 000, the slot of an office in core/org.
// Covering tests: test/desk-person-numbers.test.ts, test/desk-cadre-numbers.test.ts.

/** The size of one block. */
export const ID_BLOCK = 100_000;

/** The biggest number of the block among `numbers` (all positive) + 1; other blocks are not read. */
export function nextInBlock(numbers: readonly number[], block: number): number {
  const low = block * ID_BLOCK;
  return numbers.reduce((top, n) => (n > top && n < low + ID_BLOCK ? n : top), low) + 1;
}

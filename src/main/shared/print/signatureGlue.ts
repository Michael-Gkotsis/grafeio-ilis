// Keeps the signatures of a sheet on the same page as the last rows of its table.
//
// Purpose: `glueSignature` joins the closing rows with no border (title of the signature, empty rows for the pen,
//   names) and the last 2 filled units of the table above them into ONE unit, which the page planner never splits.
// Does NOT: measure rows, plan pages (planFit.ts) or read the file (sheetGeo.ts).
// Owner layer: main (architecture), `shared/print`. Pure array work; no Electron, no fs.
// Why: before, only a last block of its own was joined to the table. A signature that stood in the same block as the
//   table, or in two blocks (e.g. «Ο ΔΙΟΙΚΗΤΗΣ» and «Ο ΕΚΠΑΙΔΕΥΤΗΣ» with an empty row between), went alone to a page
//   (P-189). The tail is now found from the last row with a border, whatever the blocks are.
// Covering test: test/pr211-print-first-proposal.test.ts and test/print-layout.test.ts.

/** The longest closing part (rows) that is treated as a signature. A bigger one is a part of the sheet. */
const MAX_TAIL_ROWS = 12;
/** How many filled units of the table go with the signature. */
const TABLE_ROWS_WITH_SIGNATURE = 2;

/**
 * Joins the closing signature rows with the last rows of the table into one unit.
 * @param blocks the blocks of the sheet (each a list of units; a unit is rows that never split)
 * @param framed rows with a border (the table)
 * @param blank rows with nothing in them
 * @returns the same blocks when there is no signature tail or no table before it; else a new list where the tail and
 *   the last filled units of the table are one unit of a block of their own
 */
export function glueSignature(blocks: number[][][], framed: Set<number>, blank: Set<number>): number[][][] {
  const flat = blocks.flatMap((b, bi) => b.map((unit) => ({ unit, bi })));
  const isFramed = (unit: number[]) => unit.some((r) => framed.has(r));
  const isBlank = (unit: number[]) => unit.every((r) => blank.has(r));
  // the tail: the units after the last unit with a border; a sheet with no border at all keeps the old rule (the last
  // block is the tail when there is a block before it)
  const framedAt = flat.map((f) => isFramed(f.unit)).lastIndexOf(true);
  const lastFramed =
    framedAt >= 0 ? framedAt : blocks.length > 1 ? flat.length - blocks[blocks.length - 1].length - 1 : -1;
  if (lastFramed < 0 || lastFramed === flat.length - 1) return blocks;
  const tail = flat.slice(lastFramed + 1);
  if (tail.every((f) => isBlank(f.unit))) return blocks;
  if (tail.reduce((n, f) => n + f.unit.length, 0) > MAX_TAIL_ROWS) return blocks;
  // the last filled units of the table (with the blank ones between them)
  let from = lastFramed + 1;
  let filled = 0;
  while (from > 0 && filled < TABLE_ROWS_WITH_SIGNATURE) {
    from--;
    if (!isBlank(flat[from].unit)) filled++;
  }
  const joined = flat.slice(from).flatMap((f) => f.unit);
  const kept = flat
    .slice(0, from)
    .reduce<{ bi: number; units: number[][] }[]>((groups, f) => {
      const last = groups[groups.length - 1];
      if (last && last.bi === f.bi) last.units.push(f.unit);
      else groups.push({ bi: f.bi, units: [f.unit] });
      return groups;
    }, [])
    .map((g) => g.units);
  return [...kept, [joined]];
}

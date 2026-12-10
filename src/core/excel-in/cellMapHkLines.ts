// Single lines under the table of an ΗΚΑΙ form, as proposals: «ΤΙΜΩΡΗΜΕΝΟΙ: 3» (step 3b of the template map, PR 2.14).
//
// Purpose: `hkLines` gives the yellow cells of the lines outside a table: a label the app reads with certainty as a
//   state («ΕΛΕΥΘΕΡΟΙ ΥΠΗΡΕΣΙΑΣ:», «ΝΟΣΟΚΟΜΕΙΟ:») and the box after it (`HkSheet.boxes`, found by main: the first cell
//   with a cell look to the right of the label). The rule is the one of `leftGuess` (what the user already sees when
//   he picks such a cell), so a proposal is never different from the ready answer of the panel. `lineLabels` = the
//   labels main looks the box up for.
// Does NOT: read a file, change the draft (the screen puts the cells in `HkDraft.own` when the user accepts) or
//   propose inside a table: a label that is a heading (answered or proposed), a cell that has an answer, a formula or a
//   merge child, and a row where another label follows at once give nothing.
// Owner layer: core/excel-in (pure).
// Why: the lines under the table took the user one press more than the table: pick the cell, check the answer, «Βάλε»,
//   for each of 6 to 10 lines (P-079). Now they are yellow cells with the rest of the proposals.
// Covering test: test/pr214-hk.test.ts.
import type { Settings } from '../model/settings';
import { hkRowList } from '../people/hkRows';
import type { MapHead } from './cellMapTypes';
import { COL_SKIP, headGuesser, isLabel, type CrossCell, type HkSheet } from './cellMapHk';
import { hkPropCells, hkSlots, leftGuess, type HkDraft } from './cellMapHkDraft';
import { refRC } from './cellMapShift';

/** The labels of the sheet that the app reads with certainty as a state: the ones a single line can start with. */
export function lineLabels(sheet: HkSheet, settings: Settings): string[] {
  const guess = headGuesser(settings);
  return Object.keys(sheet.texts).filter(
    (ref) => refRC(ref).r > 0 && isLabel(sheet.texts[ref]) && guess(sheet.texts[ref])?.t === 'col',
  );
}

/**
 * The yellow cells of the single lines.
 * @param d the draft: its headings, answers and taken-out cells are not proposed again
 * @param props the open proposals of headings: their labels and their cells belong to the table
 * @returns cells with `who` = `of` = the label they were read from; none for a sheet with no `boxes`
 */
export function hkLines(d: HkDraft, props: MapHead[], sheet: HkSheet, settings: Settings): CrossCell[] {
  const boxes = sheet.boxes || {};
  if (!Object.keys(boxes).length) return [];
  const used = new Set([
    ...d.heads.map((head) => head.ref),
    ...props.map((head) => head.ref),
    ...d.off,
    ...hkSlots(d, sheet).map((slot) => slot.ref),
    ...hkPropCells(d, props, sheet).map((cell) => cell.ref),
    ...sheet.fx,
    ...(sheet.kids || []),
  ]);
  const guess = headGuesser(settings);
  const rows = hkRowList(settings.lists);
  return Object.keys(boxes).flatMap((label): CrossCell[] => {
    const ref = boxes[label];
    const read = used.has(label) || used.has(ref) ? null : guess(sheet.texts[label] || '');
    // a state the user said is not on this form gets no proposal
    const off =
      read?.t === 'col' && read.col.t === 'state' && read.col.keys.every((k) => d.skip.includes(COL_SKIP + k));
    return read?.t === 'col' && !off && leftGuess(ref, sheet, settings)?.ref === label
      ? [{ ref, row: { keys: rows }, col: read.col, who: label, of: label }]
      : [];
  });
}

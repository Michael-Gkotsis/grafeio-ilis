// The boxes of the single lines of an ΗΚΑΙ form: where the number goes next to a label like «ΤΙΜΩΡΗΜΕΝΟΙ:».
//
// Purpose: `lineBoxes` gives, for every label the app reads as a state (`lineLabels`), the first cell to its right
//   with a cell look (a border, a fill: style not 0) that holds no label, formula or merge child. The screen turns
//   these into proposals (core/excel-in/cellMapHkLines.ts).
// Does NOT: write a file, decide what a box counts (the core does) or look at cells far from a label (6 columns).
// Owner layer: main (architecture); it reads the looks of the file, so it is not in core.
// Why: the model has the texts of the cells only, and an empty box has no text: without its look the app cannot say
//   which cell of the row is the number (PR 2.14, P-079).
// Covering test: test/pr214-hk.test.ts.
import type { Settings } from '../core/model/settings';
import type { HkSheet } from '../core/excel-in/cellMapHk';
import { lineLabels } from '../core/excel-in/cellMapHkLines';
import { rcRef, refRC } from '../core/excel-in/cellMapShift';
import { Workbook } from './shared/excel/xlsx';

/** The same reach as `leftGuess`. */
const REACH = 6;

/**
 * @param buf the form as the screen shows it
 * @param name the sheet of the map
 * @returns label → box, only for labels that have one; empty when the sheet cannot be read
 */
export async function lineBoxes(
  buf: Buffer,
  name: string,
  sheet: HkSheet,
  settings: Settings,
): Promise<Record<string, string>> {
  const labels = lineLabels(sheet, settings);
  if (!labels.length) return {};
  try {
    const ws = await (await Workbook.open(buf)).sheet(name);
    const blocked = new Set([...sheet.fx, ...(sheet.kids || [])]);
    const looks = (ref: string) => !blocked.has(ref) && (ws.style(ref) ?? 0) !== 0;
    return Object.fromEntries(
      labels.flatMap((label): [string, string][] => {
        const at = refRC(label);
        const cells = Array.from({ length: REACH }, (_, i) => rcRef(at.r, at.c + 1 + i));
        const stop = cells.findIndex((ref) => sheet.texts[ref] && /\p{L}/u.test(sheet.texts[ref]));
        const box = cells.slice(0, stop < 0 ? REACH : stop).find(looks);
        return box ? [[label, box]] : [];
      }),
    );
  } catch {
    return {};
  }
}

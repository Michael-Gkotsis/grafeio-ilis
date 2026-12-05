// The PROPOSALS of the screen «Χάρτης…» for the back page of the ΗΚΑΙ (template map, step 5c).
//
// Purpose: `proposeBack` = what the app reads from the words of one sheet becomes yellow cells the user accepts or
//   changes: the sections of the day's changes and the single items of the back page.
// Does NOT: write a file or put a cell into a map: a proposal enters the map only when the user accepts it. It gives
//   no value (shared/forms/cellBack.ts does).
// Owner layer: main (architecture); it reads the cell looks of the file, so it is not in core.
// Why: sections come from `locateBack` (core/excel-in/backForm.ts): one cell right of the label, or the rows below it
//   (at most 40, and only the ones with a cell look when the first one has it). They are proposed only on a sheet with
//   three or more different sections: two words («ΕΓΓΡΑΦΕΣ», «ΔΙΑΓΡΑΦΕΣ») are often number columns of the front page.
//   Single items come from `mapHkBack` (tplmap.ts). Only an empty cell with no formula is proposed, the first of its
//   merge.
// Covering test: test/cell-map-back.test.ts.
import type { AppState } from '../core/model/state';
import { locateBack, type BackSection } from '../core/excel-in/backForm';
import type { MapSlot } from '../core/excel-in/cellMap';
import { isBackSec, type BackItem, type BackOne } from '../core/excel-in/cellMapBack';
import { refRC } from '../core/excel-in/cellMapShift';
import { buildLexicon } from '../core/excel-in/lexicon';
import { Grid, cellRef, type SheetModel } from '../core/excel-in/sheetModel';
import { Workbook, type Sheet, type XlValue } from './shared/excel/xlsx';
import { mapHkBack, type HkBack } from './tplmap';

/** The most rows of one section that are proposed. */
const MAX_ROWS = 40;
const ONE_KEYS: [keyof HkBack, BackOne][] = [
  ['off', 'off'],
  ['ly', 'ly'],
  ['dy', 'dy'],
  ['night', 'night'],
  ['day24', 'day24'],
  ['vType', 'vType'],
  ['vProv', 'vProv'],
  ['vKin', 'vKin'],
  ['vMaint', 'vMaint'],
  ['vDmg', 'vDmg'],
  ['accT', 'accT'],
  ['accP', 'accP'],
  ['accM', 'accM'],
];

/** A cell a proposal names: row and column from 0, the item and its row number in a section. */
type Want = { r: number; c: number; item: BackItem; i: number };

const sheetOf = async (buf: Buffer, name: string): Promise<Sheet | null> => {
  try {
    return await (await Workbook.open(buf)).sheet(name);
  } catch {
    return null;
  }
};

/** The cells of one section: its rows cut to the ones with a cell look when the first row has one. */
function sectionCells(section: BackSection, styled: (r: number, c: number) => boolean): Want[] {
  const all = section.slots.slice(0, MAX_ROWS);
  const first = all[0];
  const cut = section.layout === 'below' && first && styled(first.r, first.c);
  const plain = cut ? all.findIndex((slot) => !styled(slot.r, slot.c)) : -1;
  const rows = plain > 0 ? all.slice(0, plain) : all;
  return rows.map((slot, i) => ({ r: slot.r, c: slot.c, item: section.id as BackItem, i }));
}

/**
 * The cells of every section the app is sure about, in the order of the sheet; nothing when the sheet has fewer than
 * three different sections.
 */
async function sectionWants(buf: Buffer, sh: SheetModel, s: AppState): Promise<Want[][]> {
  const form = locateBack(sh, { lex: buildLexicon({ lists: s.settings.lists }) });
  const sure = (form?.sections || []).filter((section) => section.state === 'sure' && isBackSec(section.id));
  if (new Set(sure.map((section) => section.id)).size < 3) return [];
  const ws = await sheetOf(buf, sh.name);
  const styled = (r: number, c: number): boolean => {
    const style = ws?.style(cellRef(r, c));
    return style != null && style !== 0;
  };
  return sure.map((section) => sectionCells(section, styled));
}

/**
 * The proposals of the back page for one sheet.
 * @param buf the file as the screen shows it (after the row changes of the draft)
 * @param sh the model of the sheet to read
 * @returns `back` cells with no sheet name, each cell once
 */
export async function proposeBack(buf: Buffer, sh: SheetModel, s: AppState): Promise<MapSlot[]> {
  const grid = new Grid(sh);
  const free = (want: Want): boolean => {
    const merge = grid.mergeOf(want.r, want.c);
    const child = !!merge && (merge.r1 !== want.r || merge.c1 !== want.c);
    return !child && !grid.isFormula(want.r, want.c) && grid.text(want.r, want.c) === '';
  };
  // a cell is proposed once: the first item that asks for it keeps it
  const add = (kept: Want[], wants: Want[]): Want[] =>
    wants.reduce(
      (all, want) => (all.some((x) => x.r === want.r && x.c === want.c) || !free(want) ? all : [...all, want]),
      kept,
    );
  // the first section of each kind that gives a cell
  const sections = (await sectionWants(buf, sh, s)).reduce(
    (kept, cells) => (cells.length && kept.some((x) => x.item === cells[0].item) ? kept : add(kept, cells)),
    [] as Want[],
  );
  const merges = sh.merges.map((m) => ({ r1: m.r1 + 1, c1: m.c1 + 1, r2: m.r2 + 1, c2: m.c2 + 1 }));
  const back = mapHkBack(sh.rows as XlValue[][], merges, s.settings.place || '');
  const ones = ONE_KEYS.flatMap(([key, item]): Want[] => {
    const ref = back[key];
    if (!ref) return [];
    const at = refRC(ref);
    return [{ r: at.r - 1, c: at.c - 1, item, i: 0 }];
  });
  return add(sections, ones).map(
    (want): MapSlot => ({ ref: cellRef(want.r, want.c), t: 'back', item: want.item, i: want.i }),
  );
}

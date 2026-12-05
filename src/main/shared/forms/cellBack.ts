// The back page of the ΗΚΑΙ with a template map (step 5c, core/excel-in/cellMapBack.ts).
//
// Purpose: `backWrites` = what every `back` cell of the map writes on day `d`, and what the export must say.
//   `fillWithMap` (cellFill.ts) takes the writes and passes them through `safeWrite` with the other map cells, so a
//   cell with a formula or inside a merge is not written. `backLines` / `backOnes` = the values of the day.
//     a section with ONE cell: all the lines of the day in the cell (after `safeWrite`, `finish` writes them again with
//       wrap and row height, as the app's own form does);
//     a section with SEVERAL cells: every change is wrapped to the width of the first cell (with its merge) and takes
//       as many cells as it needs; a change that does not fit whole is not written and the export says it;
//     a single item: what the app's own form writes there (officers of the day, Λ/Υ, Δ/Υ, guards, vehicles, accidents).
// Does NOT: find the cells (the user says them on the screen; cellBackPropose.ts proposes them), add rows to a
//   section, or write anything itself before `finish`.
// Owner layer: main (architecture), `shared/forms`. It needs the widths of the columns, so it is not in core.
// Why: the lines of the sections are the same as on a form of another unit with no map (`backEntries` of
//   main/backFill.ts), with a number «1.» «2.» for each section. An item of the day with no cell: the export says it,
//   unless the user said «not on this form». A map with no back page cell at all gives ONE line, only on a day with
//   changes, so a map made before step 5c tells the user once what it does not write.
// Covering test: test/cell-map-back.test.ts, test/cell-map.test.ts (a map with no back page cell).
import type { AppState } from '../../../core/model/state';
import { fullName, type Person } from '../../../core/model/person';
import { hkOn } from '../../../core/model/settingsAccess';
import type { ISODate } from '../../../core/lib/dates';
import { hkaiVeh } from '../../../core/assets/vehicles';
import { hkOffText } from '../../../core/cadre/cadre';
import { seatMap } from '../../../core/duty/indexes';
import { postBy } from '../../../core/duty/posts';
import { hkOrgans } from '../../../core/hkai/hkaiText';
import { rankTxt } from '../../../core/people/ranks';
import { DEFAULT_FORMAT, numLabel, wrapText } from '../../../core/excel-in/backForm';
import type { CellMap } from '../../../core/excel-in/cellMap';
import {
  BACK_LABEL,
  BACK_ONES,
  BACK_SECS,
  BACK_SHORT,
  BACK_SKIP,
  backKey,
  backSkipped,
  isBackSec,
  isBackSlot,
  type BackItem,
  type BackOne,
  type BackSec,
  type BackSlot,
} from '../../../core/excel-in/cellMapBack';
import { refRC } from '../../../core/excel-in/cellMapShift';
import { backEntries } from '../../backFill';
import type { PlannedWrite } from '../../safeWrite';
import { textPx } from '../../textfit';
import type { Sheet, Workbook } from '../excel/xlsx';

// the font and the digit width the app's own back page is measured with (backFill.ts)
const FONT = { name: 'Calibri', sz: 11, b: false };
const MDW = 7;

/** The lines of every section on day `d`, as they are written (with their number). */
export function backLines(s: AppState, d: ISODate): Record<BackSec, string[]> {
  const entries = backEntries(s, d, DEFAULT_FORMAT);
  const linesOf = (sec: BackSec): string[] =>
    entries
      .filter((entry) => entry.sec === sec)
      .reduce(
        (state, entry) => {
          // only the numbered entries of the section count for the number
          const n = entry.numbered ? state.n + 1 : state.n;
          const number = entry.numbered ? numLabel(n, DEFAULT_FORMAT) + ' ' : '';
          return { n, lines: [...state.lines, number + entry.text] };
        },
        { n: 0, lines: [] as string[] },
      ).lines;
  return Object.fromEntries(BACK_SECS.map((sec) => [sec, linesOf(sec)])) as Record<BackSec, string[]>;
}

/** How many night guards and 24-hour duties the seats of day `d` hold. */
function guardCounts(s: AppState, d: ISODate): { night: number; day24: number } {
  return Object.keys(s.guards[d] || {}).reduce(
    (count, k) => {
      const post = postBy(s, k);
      if (!post) return count;
      const night = post.kind === 'th' || post.kind === 'sk' || post.kind === 'op';
      return night ? { ...count, night: count.night + 1 } : { ...count, day24: count.day24 + 1 };
    },
    { night: 0, day24: 0 },
  );
}

/** The single items on day `d`. null = the day has nothing, or the unit does not use the item. */
export function backOnes(s: AppState, d: ISODate): Record<BackOne, string | number | null> {
  const personById = seatMap(s);
  const organs = hkOrgans(s, d);
  const who = (id: number | undefined): string | null => {
    const person: Person | undefined = id != null ? personById.get(id) : undefined;
    if (!person) return null;
    return [rankTxt(person), person.spec ? '(' + person.spec + ')' : '', fullName(person)].filter(Boolean).join(' ');
  };
  const ly = who(organs.ly);
  const dy = who(organs.dy);
  const guards = hkOn(s.settings, 'grd') ? guardCounts(s, d) : { night: 0, day24: 0 };
  const veh = hkOn(s.settings, 'veh') ? hkaiVeh(s, d) : undefined;
  const texts = hkOn(s.settings, 'acc') ? s.hkaiManual?.[d]?.text || {} : {};
  const acc = (key: 'accT' | 'accP' | 'accM'): string | null => texts[key]?.trim() || null;
  return {
    off: hkOffText(s, d) || null,
    ly: ly ? 'Λ/Υ: ' + ly : null,
    lyN: ly,
    dy: dy ? 'Δ/Υ: ' + dy : null,
    dyN: dy,
    night: guards.night || null,
    day24: guards.day24 || null,
    vType: veh?.type || null,
    vProv: veh?.prov ?? null,
    vKin: veh?.kin ?? null,
    vMaint: veh?.maint ?? null,
    vDmg: veh?.dmg ?? null,
    accT: acc('accT'),
    accP: acc('accP'),
    accM: acc('accM'),
  };
}

/** What the back page cells of a map write on a day. `finish` runs after `safeWrite` with the cells it wrote. */
export interface BackFill {
  plan: PlannedWrite[];
  warnings: string[];
  finish(written: { sheet: string; ref: string }[]): Promise<void>;
}

/** A value for a map cell, before it becomes a planned write. */
type Put = { slot: BackSlot; value: string | number | null };

/**
 * A section with several cells: every change takes as many cells as its wrapped lines. After the first change that
 * does not fit whole, no later change is written, so the numbers stay in order.
 * @param max the width of a cell in pixels; 0 = unknown (the sheet is missing): no wrap
 * @returns the cells with their text (the cells left over are emptied) and how many changes were not written
 */
function sectionPuts(cells: BackSlot[], lines: string[], max: number): { puts: Put[]; lost: number } {
  const placed = lines.reduce(
    (state, line) => {
      const parts = max ? wrapText(line, (text) => textPx(text, FONT), max) : [line];
      if (state.full || state.at + parts.length > cells.length) return { ...state, full: true, lost: state.lost + 1 };
      const puts = parts.map((text, i): Put => ({ slot: cells[state.at + i], value: text }));
      return { ...state, at: state.at + parts.length, puts: [...state.puts, ...puts] };
    },
    { at: 0, full: false, lost: 0, puts: [] as Put[] },
  );
  const rest = cells.slice(placed.at).map((slot): Put => ({ slot, value: null }));
  return { puts: [...placed.puts, ...rest], lost: placed.lost };
}

/** The width a line may take in the cell `ref` (with its merge), in pixels; at least 40. */
function widthOf(ws: Sheet, ref: string): number {
  const at = refRC(ref);
  const merge = ws.mergeAt(ref) || { c1: at.c, c2: at.c };
  const cols = Array.from({ length: merge.c2 - merge.c1 + 1 }, (_, i) => merge.c1 + i);
  return Math.max(40, cols.reduce((px, c) => px + Math.floor(ws.colWidth(c) * MDW), 0) - 8);
}

const changes = (n: number, day = ''): string =>
  n === 1 ? '1 μεταβολή' + day + ' δεν γράφτηκε' : n + ' μεταβολές' + day + ' δεν γράφτηκαν';

/** The items of the day with no cell, as warnings of an ΗΚΑΙ map. */
function lostWarnings(
  map: CellMap,
  slots: BackSlot[],
  lines: Record<BackSec, string[]>,
  ones: Record<BackOne, string | number | null>,
): string[] {
  const total = BACK_SECS.reduce((sum, sec) => sum + lines[sec].length, 0);
  if (!slots.length && !(map.skip || []).some((key) => key.startsWith(BACK_SKIP))) {
    if (!total) return [];
    return [
      'Ο χάρτης δεν έχει κελιά για την πίσω σελίδα (εγγραφές, διαγραφές, άδειες, ποινές, αιτήσεις, λοιπά): ' +
        changes(total, ' της μέρας') +
        '. Για να γράφονται, πες τα κελιά τους στο «Χάρτης…» (Ρυθμίσεις › Αρχεία Excel).',
    ];
  }
  const have = new Set<BackItem>(slots.map((slot) => backKey(slot.item)));
  const skipped = backSkipped(map.skip);
  const open = (item: BackItem): boolean => !have.has(item) && !skipped.has(item);
  const secs = BACK_SECS.filter((sec) => lines[sec].length && open(sec)).map(
    (sec) => 'Ο χάρτης δεν έχει κελί για «' + BACK_LABEL[sec] + '» της πίσω σελίδας: ' + changes(lines[sec].length),
  );
  const lostOnes = BACK_ONES.filter(
    (one) => backKey(one) === one && ones[one] != null && ones[one] !== '' && open(one),
  );
  const singles = lostOnes.length
    ? [
        'Ο χάρτης δεν έχει κελί για: ' +
          lostOnes.map((one) => BACK_SHORT[one]).join(', ') +
          ' (πίσω σελίδα). ' +
          (lostOnes.length === 1 ? 'Δεν γράφτηκε.' : 'Δεν γράφτηκαν.'),
      ]
    : [];
  return [...secs, ...singles];
}

const noRoom = (item: BackSec, lost: number, rows: number): string =>
  'Στην ενότητα «' +
  BACK_LABEL[item] +
  '» της πίσω σελίδας ' +
  (lost === 1 ? 'δεν χωρά 1 μεταβολή: δεν γράφτηκε' : 'δεν χωράνε ' + lost + ' μεταβολές: δεν γράφτηκαν') +
  ' (το έντυπο έχει ' +
  rows +
  ' γραμμές για αυτήν)';

const sheetOrNull = async (wb: Workbook, name: string): Promise<Sheet | null> => {
  try {
    return await wb.sheet(name);
  } catch {
    return null;
  }
};

/** One item of the map with its cells: the values, a warning, and the lines `finish` writes again (one-cell section). */
interface ItemFill {
  puts: Put[];
  warning?: string;
  rich?: { slot: BackSlot; lines: string[] };
}

/**
 * The values of every `back` cell of `map` on day `d`.
 * @param wb the workbook in memory, after the row changes of the map (the widths of its columns set the wrap)
 * @returns the planned writes, the warnings, and `finish`: after `safeWrite`, a section in one cell is written again
 *   with wrap and row height, only when the cell was written
 */
export async function backWrites(wb: Workbook, s: AppState, d: ISODate, map: CellMap): Promise<BackFill> {
  const slots = map.slots.filter(isBackSlot);
  if (!slots.length && map.kind !== 'hkai') return { plan: [], warnings: [], finish: async () => {} };
  const lines = backLines(s, d);
  const ones = backOnes(s, d);
  const sheetOf = (slot: BackSlot): string => slot.sheet || map.sheet;
  const byItem = slots.reduce(
    (cells, slot) => cells.set(slot.item, [...(cells.get(slot.item) || []), slot]),
    new Map<BackItem, BackSlot[]>(),
  );
  const fillItem = async (item: BackItem, picked: BackSlot[]): Promise<ItemFill> => {
    if (!isBackSec(item)) return { puts: picked.map((slot) => ({ slot, value: ones[item] })) };
    const cells = [...picked].sort((a, b) => a.i - b.i);
    const mine = lines[item];
    if (cells.length === 1)
      return {
        puts: [{ slot: cells[0], value: mine.join('\n') || null }],
        ...(mine.length ? { rich: { slot: cells[0], lines: mine } } : {}),
      };
    // several cells: the width of the first one sets where a line wraps; a missing sheet is reported by safeWrite
    const sheet = await sheetOrNull(wb, sheetOf(cells[0]));
    const placed = sectionPuts(cells, mine, sheet ? widthOf(sheet, cells[0].ref) : 0);
    return { puts: placed.puts, ...(placed.lost ? { warning: noRoom(item, placed.lost, cells.length) } : {}) };
  };
  const fills: ItemFill[] = [];
  // ordered: the sheets are read one after the other (the workbook reads a sheet once)
  for (const [item, picked] of byItem) fills.push(await fillItem(item, picked));
  const plan = fills.flatMap((fill) =>
    fill.puts.map(({ slot, value }): PlannedWrite => {
      const at = refRC(slot.ref);
      return { sheet: sheetOf(slot), r: at.r - 1, c: at.c - 1, value };
    }),
  );
  const warnings = [
    ...fills.flatMap((fill) => (fill.warning ? [fill.warning] : [])),
    ...(map.kind === 'hkai' ? lostWarnings(map, slots, lines, ones) : []),
  ];
  const rich = fills.flatMap((fill) => (fill.rich ? [fill.rich] : []));
  const finish = async (written: { sheet: string; ref: string }[]): Promise<void> => {
    const done = rich.filter(({ slot }) => written.some((w) => w.sheet === sheetOf(slot) && w.ref === slot.ref));
    // ordered: each write changes the shared strings of the one workbook
    for (const { slot, lines: text } of done)
      await wb.setRich(
        await wb.sheet(sheetOf(slot)),
        slot.ref,
        text.map((t) => [{ t }]),
      );
  };
  return { plan, warnings, finish };
}

// The two Excel books of the cadre leave: «ΑΔΕΙΕΣ-ΑΠΑΛΛΑΓΕΣ ΣΤΕΛΕΧΩΝ» and «ΠΡΟΓΡΑΜΜΑ ΑΔΕΙΩΝ ΣΤΕΛΕΧΩΝ».
//
// Purpose: `cadreLeaveBook` (balances of all, and the sheet of one member) and `cadrePlanBook` (one sheet for the month
//   shown on the screen: members × days with the status code, grey weekends and holidays, a legend below).
// Does NOT: compute the numbers (core/cadre/balance.ts and plan.ts do, the same as the screen) or write the file.
// Owner layer: main (architecture); heavy: it needs ExcelJS, so it is loaded only inside the excel bundle.
// Why: ported from main (#341, #342, 17/11). New files, apart from ΣΤΕΛΕΧΗ.xlsx.
// Covering test: test/cadre-balance.test.ts, test/cadre-plan.test.ts.
import type ExcelJS from 'exceljs';
import { MONTHS, type ISODate } from '../shared/dates';
import { leaveSheets } from '../shared/cadreBalance';
import { planSheet } from '../shared/cadrePlan';
import { upperOrd } from '../shared/text';
import type { AppState } from '../shared/domain';
import { fileNameOf } from '../shared/fileNames';
import { fitBook } from './xlsx';
import { addSheets, border, GREY, lookOf, newBook, type Made } from './excelKit';

// Άδειες και απαλλαγές στελεχών (Michael, 17/11): ΝΕΟ αρχείο, χωριστό από το ΣΤΕΛΕΧΗ.xlsx· υπόλοιπα όλων και, από την καρτέλα, η καρτέλα του στελέχους
export async function cadreLeaveBook(s: AppState, year: number, d: ISODate, cid?: string): Promise<Made> {
  const wb = newBook(d);
  const marks = addSheets(wb, s, leaveSheets(s, year, d, cid), 'main');
  return {
    name: fileNameOf(s.settings, 'cadreLeave', { text: String(year) }),
    data: await fitBook(Buffer.from(await wb.xlsx.writeBuffer())),
    marks,
  };
}
type PlanSheetData = ReturnType<typeof planSheet>;
type PlanLook = ReturnType<typeof lookOf>;

const PLAN_FIX = 3; // the fixed columns: Α/Α, ΒΑΘΜΟΣ, ΟΝΟΜΑΤΕΠΩΝΥΜΟ

// Η κεφαλίδα (ΑΑ, βαθμός, όνομα, μέρες, υπόλοιπο) και μία γραμμή ανά στέλεχος, με γκρι ΣΚ/αργίες· «ΚΑΝΕΝΑΣ» όταν δεν υπάρχει γραμμή
function planGrid(ws: ExcelJS.Worksheet, sh: PlanSheetData, { F, Z, al, FT }: PlanLook, W: number): void {
  const nd = sh.days.length;
  const head = ws.getRow(3);
  const heads = ['Α/Α', 'ΒΑΘΜΟΣ', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', ...sh.days.map((x) => x.n + '\n' + x.dow), 'ΥΠΟΛΟΙΠΟ ΑΔΕΙΩΝ'];
  for (const [i, h] of heads.entries()) {
    const c = head.getCell(i + 1);
    c.value = h;
    c.font = FT.head;
    c.alignment = { ...al, wrapText: true };
    c.border = border;
    const sd = i >= PLAN_FIX && i < PLAN_FIX + nd ? sh.shade[i - PLAN_FIX] : '';
    if (sd) c.fill = GREY[sd];
  }
  for (const [j, r] of sh.rows.entries()) {
    const row = ws.getRow(4 + j);
    for (const [i, v] of [j + 1, r.rank, r.name, ...r.cells, r.left].entries()) {
      const c = row.getCell(i + 1);
      c.value = v;
      c.border = border;
      c.font = FT.data;
      c.alignment = i === 2 ? { ...al, horizontal: 'left' as const } : al;
      if (i >= PLAN_FIX && i < PLAN_FIX + nd) {
        const sd = sh.shade[i - PLAN_FIX];
        if (sd) c.fill = GREY[sd];
        if (v) c.font = { ...FT.data, bold: true };
      }
    }
  }
  if (!sh.rows.length) {
    ws.mergeCells(4, 1, 4, W);
    const c = ws.getCell(4, 1);
    c.value = 'ΚΑΝΕΝΑΣ';
    c.alignment = { horizontal: 'center' };
    c.font = { name: F, italic: true, size: Z };
  }
}

// Υπόμνημα: κωδικός = όνομα, και τι σημαίνει το γκρι. Επιστρέφει τη γραμμή του υπομνήματος
function planLegend(ws: ExcelJS.Worksheet, sh: PlanSheetData, { F, Z }: PlanLook, W: number): number {
  const foot = 4 + Math.max(1, sh.rows.length) + 1;
  const small = { name: F, size: Math.max(7, Z - 2), italic: true };
  ws.mergeCells(foot, 1, foot, W);
  ws.getCell(foot, 1).value =
    'ΥΠΟΜΝΗΜΑ: ' + (sh.legend.map((l) => l.code + ' = ' + l.name).join(' · ') || 'ΚΑΜΙΑ ΚΑΤΑΣΤΑΣΗ ΤΟΝ ΜΗΝΑ');
  ws.getCell(foot, 1).font = small;
  ws.getCell(foot, 1).alignment = { horizontal: 'left', wrapText: true };
  ws.mergeCells(foot + 1, 1, foot + 1, W);
  ws.getCell(foot + 1, 1).value = 'ΑΝΟΙΧΤΟ ΓΚΡΙ: ΣΑΒΒΑΤΟ ΚΑΙ ΚΥΡΙΑΚΗ · ΣΚΟΥΡΟ ΓΚΡΙ: ΑΡΓΙΑ';
  ws.getCell(foot + 1, 1).font = small;
  ws.getCell(foot + 1, 1).alignment = { horizontal: 'left' };
  ws.getRow(foot).height = Math.max(
    16,
    Math.ceil(('ΥΠΟΜΝΗΜΑ: ' + sh.legend.map((l) => l.code + ' = ' + l.name).join(' · ')).length / (W * 3)) * 14,
  );
  return foot;
}

// Πλάτη στηλών: όσο θέλει το μεγαλύτερο κείμενο, με άνω όριο (οι μέρες στενές)
function planColumns(ws: ExcelJS.Worksheet, sh: PlanSheetData, { colWidth }: PlanLook, W: number): void {
  const rows = sh.rows;
  ws.getColumn(1).width = colWidth(4, 'Α/Α', [rows.length]);
  ws.getColumn(2).width = Math.min(
    14,
    colWidth(
      8,
      'ΒΑΘΜΟΣ',
      rows.map((r) => r.rank),
    ),
  );
  ws.getColumn(3).width = Math.min(
    30,
    colWidth(
      18,
      'ΟΝΟΜΑΤΕΠΩΝΥΜΟ',
      rows.map((r) => r.name),
    ),
  );
  for (let j = 0; j < sh.days.length; j++)
    ws.getColumn(PLAN_FIX + 1 + j).width = Math.min(
      8,
      colWidth(
        3.2,
        String(sh.days[j].n),
        rows.map((r) => r.cells[j]),
        true,
      ),
    );
  ws.getColumn(W).width = Math.min(
    30,
    colWidth(
      14,
      'ΥΠΟΛΟΙΠΟ ΑΔΕΙΩΝ',
      rows.map((r) => r.left),
    ),
  );
}

// Πρόγραμμα αδειών στελεχών (Michael, 17/11): ΝΕΟ αρχείο, ένα φύλλο για τον μήνα (ym) που φαίνεται στην οθόνη: στελέχη × μέρες με τον κωδικό
// της κατάστασης, γκρι ΣΚ και αργίες, υπόμνημα από κάτω. Τα δεδομένα βγαίνουν από το shared/cadrePlan.ts (ίδια με την οθόνη)
export async function cadrePlanBook(s: AppState, ym: string, d: ISODate, filter = 'all'): Promise<Made> {
  const wb = newBook(d);
  const sh = planSheet(s, ym, filter, d);
  const look = lookOf(s);
  const ws = wb.addWorksheet(sh.name, {
    pageSetup: {
      paperSize: 9,
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
    },
    views: [{ state: 'frozen', xSplit: 3, ySplit: 3 }],
  });
  const W = PLAN_FIX + sh.days.length + 1;
  ws.mergeCells(1, 1, 1, W);
  const t = ws.getCell(1, 1);
  t.value = upperOrd(sh.title + ' · ' + s.settings.unitName);
  t.font = look.FT.title;
  t.alignment = { horizontal: 'center' };
  planGrid(ws, sh, look, W);
  const foot = planLegend(ws, sh, look, W);
  planColumns(ws, sh, look, W);
  ws.pageSetup.printTitlesRow = '3:3';
  return {
    name: fileNameOf(s.settings, 'cadrePlan', { text: upperOrd(MONTHS[+ym.slice(5, 7) - 1]) + ' ' + ym.slice(0, 4) }),
    data: await fitBook(Buffer.from(await wb.xlsx.writeBuffer())),
    marks: [{ sheet: ws.name, key: 'main', head: [], date: [], title: ['A1'], foot: foot + 1, cols: W }],
  };
}

export { cadreDutyBook } from './excelCadreDuty';
export { dutyTotalsBook, type DutyTotalsAsk } from './excelDutyTotals';
export { monthCalBook } from './excelMonthCal';
export { unitSumBook } from './excelUnitSum';
export { personCardBook } from './excelCard';
export { analysisBook } from './excelAnalysis';
export { carrierBook } from './excelCarrier';
export { formBook } from './excelForm';
// the registers of weapons and vehicles are books of the same kind: a NEW file written from sheet models
export { assetBook, vehicleBook } from './excelAssets';
export { roomsBook, type RoomsMade } from './excelRooms';
export { armoryBook } from './excelArmory';
export { campBook } from './excelCamp';

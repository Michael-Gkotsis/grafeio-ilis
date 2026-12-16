// The tools every Excel book of the app is made with: the look (fonts, alignment, column widths), a new book and the
// grid of sheets with a title, a header and rows.
//
// Purpose: `lookOf` (letters and alignment from Settings › Γράμματα Excel), `Made` (a made book and the marks of its
//   sheets), `newBook` (fixed dates, so the same data gives the same file) and `addSheets`.
// Does NOT: build a whole book (excel.ts and excelCadre.ts do) or write a file.
// Owner layer: main (architecture); heavy: it needs ExcelJS, so it is loaded only inside the excel bundle.
// Why: moved verbatim out of excel.ts, so that the books of the cadre can use the same tools without growing it.
// Covering test: test/excel-misc.test.ts, test/cadre-excel.test.ts.
import ExcelJS from 'exceljs';
import { upperOrd } from '../shared/text';
import type { ISODate } from '../shared/dates';
import type { AppState } from '../shared/domain';
import type { RosterSheet } from '../shared/rosterLists';
import type { MadeMark } from './exports';
import { widthChars } from './textfit';
import { formPart, tablePart, xlLook, type XlPart } from '../shared/xlLook';

// Γράμματα και στοίχιση από τις Ρυθμίσεις › Γράμματα Excel (προεπιλογή Arial 12, στο κέντρο). Η γραμματοσειρά με όνομα σε
// κάθε κελί: χωρίς αυτό το LibreOffice (και ό,τι δεν είναι Excel) δείχνει άλλη, πιο φαρδιά. Τίτλος 2 μεγέθη μεγαλύτερος.
// min: πλάτος στήλης για γράμματα 10, μεγαλώνει μαζί με τα γράμματα
export function lookOf(s: AppState) {
  const L = xlLook(s.settings);
  const al = { horizontal: L.h, vertical: L.v === 'center' ? ('middle' as const) : L.v };
  // Πλάτος στήλης: όσο θέλει το μεγαλύτερο κείμενό της (από min ως max)· ό,τι περισσεύει μικραίνει ή αναδιπλώνεται στο fitBook
  const fitWidth = (min: number, vals: unknown[], max = 40, b = false) =>
    Math.round(
      Math.min(
        max,
        Math.max(
          (min * L.sz) / 10,
          ...vals.map((v) =>
            v == null || v === '' ? 0 : widthChars(upperOrd(String(v)), { name: L.font, sz: L.sz, b }),
          ),
        ),
      ) * 10,
    ) / 10;
  // στήλη πίνακα: χωράει και την επικεφαλίδα (έντονη) στο μέγεθος των ρυθμίσεων, για να μη μικραίνει στο fitBook
  const colWidth = (min: number, head: string, vals: unknown[], b = false) =>
    Math.max(fitWidth(min, vals, 40, b), fitWidth(0, [head], 30, true));
  // γράμματα ανά κομμάτι (Ρυθμίσεις › Γράμματα Excel): τίτλος έντονος, υπογραμμισμένος, 2 μεγέθη πάνω· επικεφαλίδες έντονες·
  // κεφαλίδα (γραμμές της μονάδας και ημερομηνία) έντονη στο μέγεθος των γραμμών
  const font = (p: Required<XlPart>) => ({ name: L.font, size: p.sz, bold: p.b, italic: p.i, underline: p.u });
  const hp = formPart(L, 'hdr') || {};
  const hdr = (u: boolean) => font({ sz: hp.sz ?? L.sz, b: hp.b ?? true, i: hp.i ?? false, u: hp.u ?? u });
  const FT = {
    title: font(tablePart(L, 'title', L.sz, { u: true })),
    head: font(tablePart(L, 'head')),
    data: font(tablePart(L, 'data')),
    unit: hdr(true),
    date: hdr(false),
  };
  return { F: L.font, Z: L.sz, al, fitWidth, colWidth, FT };
}

// Πού είναι σε κάθε φύλλο η κεφαλίδα (γραμμές της μονάδας), ο τόπος/ημερομηνία και ο τίτλος, και η τελευταία γραμμή
// του (foot): από κάτω μπαίνουν οι υπογραφές, και όλα μετακινούνται πάνω στο χαρτί (exports.ts signMade, Michael 22/10).
// key: ποιες θέσεις του εντύπου ισχύουν (LAYOUT_SHEETS)· τα φύλλα με την ίδια μορφή έχουν το ίδιο key
export type MadeSheet = MadeMark;
export interface Made {
  name: string;
  data: Buffer;
  marks: MadeSheet[];
}

// Σταθερή ημερομηνία στις ιδιότητες: ίδια δεδομένα, ίδιο αρχείο
export function newBook(d: ISODate) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Γραφείο Λοχία';
  wb.created = wb.modified = new Date(d + 'T00:00:00Z');
  return wb;
}
export function addSheets(wb: ExcelJS.Workbook, s: AppState, sheets: RosterSheet[], key: string): MadeSheet[] {
  const { F, Z, al, colWidth, FT } = lookOf(s);
  const marks: MadeSheet[] = [];
  const thin = { style: 'thin' as const };
  const border = { top: thin, left: thin, bottom: thin, right: thin };
  for (const sh of sheets) {
    const ws = wb.addWorksheet(sh.name, {
      pageSetup: {
        paperSize: 9,
        orientation: 'landscape',
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0,
        margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
      },
      views: [{ state: 'frozen', ySplit: 3 }],
    });
    const W = sh.head.length;
    ws.mergeCells(1, 1, 1, W);
    const t = ws.getCell(1, 1);
    t.value = upperOrd(sh.title + ' · ' + s.settings.unitName);
    t.font = FT.title;
    t.alignment = { horizontal: 'center' };
    for (const [i, h] of sh.head.entries()) {
      const c = ws.getRow(3).getCell(i + 1);
      c.value = h;
      c.font = FT.head;
      c.alignment = { ...al, wrapText: true };
      c.border = border;
    }
    for (const [j, r] of sh.rows.entries()) {
      for (const [i, v] of r.entries()) {
        const c = ws.getRow(4 + j).getCell(i + 1);
        c.value = typeof v === 'string' ? upperOrd(v) : v;
        c.font = FT.data;
        c.alignment = al;
        c.border = border;
      }
    }
    if (!sh.rows.length) {
      ws.mergeCells(4, 1, 4, W);
      const c = ws.getCell(4, 1);
      c.value = 'ΚΑΝΕΝΑΣ';
      c.alignment = { horizontal: 'center' };
      c.font = { name: F, italic: true, size: Z };
    }
    for (const [i, h] of sh.head.entries()) {
      ws.getColumn(i + 1).width = colWidth(
        ROSTER_W[h] || 12,
        h,
        sh.rows.map((r) => r[i]),
      );
    }
    ws.pageSetup.printTitlesRow = '3:3';
    marks.push({
      sheet: ws.name,
      key,
      head: [],
      date: [],
      title: ['A1'],
      foot: 3 + Math.max(1, sh.rows.length),
      cols: W,
    });
  }
  return marks;
}

// Πλάτη στηλών των καταστάσεων (Δυναμολόγιο και καταστάσεις, Michael 17/10), ανά κεφαλίδα στήλης
export const ROSTER_W: Record<string, number> = {
  'Α/Α': 5,
  ΒΑΘΜΟΣ: 9,
  'Ο/Σ': 8,
  ΕΠΙΘΕΤΟ: 18,
  ΟΝΟΜΑ: 14,
  ΠΑΤΡΩΝΥΜΟ: 14,
  ΑΣΜ: 13,
  ΤΗΛΕΦΩΝΟ: 13,
  ΘΑΛΑΜΟΣ: 9,
  ΠΟΣΤΟ: 14,
  ΡΟΛΟΣ: 14,
  'Σ.Ι.': 14,
  'ΔΙΚΑΙΩΜΑ ΔΝ': 10,
  ΕΙΔΟΣ: 18,
  ΑΠΟ: 11,
  ΕΩΣ: 11,
  ΠΑΡΑΤΗΡΗΣΗ: 22,
  ΘΕΣΗ: 20,
  'ΓΡΑΜΜΗ ΗΚΑΙ': 16,
  'ΓΡΑΜΜΗ ΗΚΑΛ': 16,
  'ΓΡΑΜΜΗ ΗΚΑΠ': 16,
  ΚΑΤΑΣΤΑΣΗ: 22,
  'ΣΤΗΛΗ ΗΚΑΙ': 18,
  'ΣΤΗΛΗ ΗΚΑΛ': 18,
  'ΣΤΗΛΗ ΗΚΑΠ': 18,
};

// Thin borders and the two greys of the cadre books (light: weekend, dark: holiday); shared by the plan and the duty book
const thin = { style: 'thin' as const };
export const border = { top: thin, left: thin, bottom: thin, right: thin };
const fill = (argb: string) => ({ type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb } });
export const GREY = { we: fill('FFD9D9D9'), hol: fill('FFBFBFBF') };

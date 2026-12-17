// Ό,τι χρειάζεται τη βιβλιοθήκη ExcelJS (βαριά): ο μηνιαίος έλεγχος υπηρεσιών (νέο αρχείο από την αρχή).
// Η ανάγνωση των Excel (Δυναμολόγιο, Αρχεία Excel) γίνεται πια με το ελαφρύ xlsx.ts.
// Χτίζεται ως χωριστό αρχείο και φορτώνεται μόνο όταν χρειαστεί (όριο μνήμης 2 GB, 12 §5).
import ExcelJS from 'exceljs';
import { hkDate, nowMin, today, type ISODate } from '../shared/dates';
import { rosterSheets } from '../shared/rosterLists';
import { W_NUM, weaponSheets } from '../shared/weapons';
import { cadreSheets } from '../shared/cadre';
import { upperOrd } from '../shared/text';
import { FREE_TAG } from '../shared/hd';
import { weekOfficer } from '../core/model/unit';
import type { AppState } from '../shared/domain';
import { colName, fitBook } from './xlsx';
import { fileNameOf } from '../shared/fileNames';
import { widthChars } from './textfit';
import { ROSTER_W, addSheets, lookOf, newBook, type Made, type MadeSheet } from './excelKit';
export type { Made } from './excelKit';
export * from './excelCadre';
export * from './excelCheck';
const unitRefs = (s: AppState) => s.settings.unit.map((_, i) => 'A' + (i + 1));

// Δυναμολόγιο και καταστάσεις (Michael, 17/10): ένα Excel, ένα φύλλο ανά φίλτρο της οθόνης (Όλοι, Άδειες, Τιμωρημένοι,
// Πόστα, Εκτός δύναμης, Με δικαίωμα ΔΝ), για μία ημερομηνία. Όλα με κεφαλαία, όπως ό,τι γράφει η εφαρμογή στα Excel.
export async function rosterLists(s: AppState, d: ISODate): Promise<Made> {
  const wb = newBook(d);
  const marks = addSheets(wb, s, rosterSheets(s, d, d === today() ? nowMin() : undefined), 'lists');
  return {
    name: fileNameOf(s.settings, 'lists', d),
    data: await fitBook(Buffer.from(await wb.xlsx.writeBuffer())),
    marks,
  };
}
// Στελέχη (Michael, 17/10): ίδια μορφή, με τα φύλλα του cadre.ts (στελέχη, καταστάσεις της ΗΚΑΙ, εκτός δύναμης)
export async function cadreLists(s: AppState, d: ISODate): Promise<Made> {
  const wb = newBook(d);
  const marks = addSheets(wb, s, cadreSheets(s, d), 'main');
  return {
    name: fileNameOf(s.settings, 'cadre', d),
    data: await fitBook(Buffer.from(await wb.xlsx.writeBuffer())),
    marks,
  };
}

// Συνολικό Δυναμολόγιο για εκτύπωση (Michael, 17/10), με την κεφαλίδα της ΗΚΑΙ: οι 3 γραμμές της μονάδας πάνω αριστερά,
// τόπος και ημερομηνία («14 ΟΚΤ 26») πάνω δεξιά, τίτλος στη μέση. Όλοι όσοι είναι σε δύναμη, κατά θάλαμο και επώνυμο.
export async function rosterPrint(s: AppState, d: ISODate): Promise<Made> {
  const wb = newBook(d);
  const mark = addRosterPrint(wb, s, d);
  const data = await fitBook(Buffer.from(await wb.xlsx.writeBuffer()));
  return { name: fileNameOf(s.settings, 'roster', d), data, marks: [mark] };
}
// «Θέσεις στο χαρτί» του Δυναμολογίου: το συνολικό και ένα από τα φύλλα του Excel, στο ίδιο αρχείο
export async function rosterPreview(s: AppState, d: ISODate): Promise<Made> {
  const wb = newBook(d);
  const mark = addRosterPrint(wb, s, d);
  const marks = addSheets(
    wb,
    s,
    rosterSheets(s, d)
      .slice(0, 1)
      .map((x) => ({ ...x, name: x.name + ' (ΦΥΛΛΟ)' })),
    'lists',
  );
  return {
    name: 'ΔΥΝΑΜΟΛΟΓΙΟ.xlsx',
    data: await fitBook(Buffer.from(await wb.xlsx.writeBuffer())),
    marks: [mark, ...marks],
  };
}
function addRosterPrint(wb: ExcelJS.Workbook, s: AppState, d: ISODate): MadeSheet {
  const sh = rosterSheets(s, d)[0];
  const { F, Z, al, colWidth, FT } = lookOf(s);
  const ws = wb.addWorksheet('ΔΥΝΑΜΟΛΟΓΙΟ', {
    pageSetup: {
      paperSize: 9,
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
    },
  });
  const thin = { style: 'thin' as const };
  const border = { top: thin, left: thin, bottom: thin, right: thin };
  const W = sh.head.length;
  const T = Math.max(5, s.settings.unit.length + 2);
  const HEAD = T + 3;
  s.settings.unit.forEach((u, i) => {
    ws.mergeCells(i + 1, 1, i + 1, 5);
    const c = ws.getCell(i + 1, 1);
    c.value = upperOrd(u);
    c.font = FT.unit;
    c.alignment = { horizontal: 'center' };
  });
  ws.mergeCells(1, W - 3, 1, W);
  const dc = ws.getCell(1, W - 3);
  dc.value = upperOrd((s.settings.place ? s.settings.place + ', ' : '') + hkDate(d));
  dc.font = FT.date;
  dc.alignment = { horizontal: 'right' };
  ws.mergeCells(T, 1, T, W);
  const t = ws.getCell(T, 1);
  t.value = upperOrd('ΣΥΝΟΛΙΚΟ ΔΥΝΑΜΟΛΟΓΙΟ ' + (s.settings.unitName || '') + ' ΤΗΣ ' + hkDate(d)).replace(/\s+/g, ' ');
  t.font = FT.title;
  t.alignment = { horizontal: 'center' };
  ws.mergeCells(T + 1, 1, T + 1, W);
  const n = ws.getCell(T + 1, 1);
  n.value = 'ΔΥΝΑΜΗ: ' + sh.rows.length;
  n.font = { name: F, size: Z };
  n.alignment = { horizontal: 'center' };
  sh.head.forEach((h, i) => {
    const c = ws.getRow(HEAD).getCell(i + 1);
    c.value = h;
    c.font = FT.head;
    c.alignment = { ...al, wrapText: true };
    c.border = border;
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9D9D9' } };
  });
  sh.rows.forEach((r, j) =>
    r.forEach((v, i) => {
      const c = ws.getRow(HEAD + 1 + j).getCell(i + 1);
      c.value = typeof v === 'string' ? upperOrd(v) : v;
      c.font = FT.data;
      c.alignment = al;
      c.border = border;
    }),
  );
  sh.head.forEach((h, i) => {
    ws.getColumn(i + 1).width = colWidth(
      ROSTER_W[h] || 12,
      h,
      sh.rows.map((r) => r[i]),
    );
  });
  ws.pageSetup.printTitlesRow = HEAD + ':' + HEAD;
  return {
    sheet: ws.name,
    key: 'print',
    head: unitRefs(s),
    date: [colName(W - 3) + 1],
    title: ['A' + T, 'A' + (T + 1)],
    foot: HEAD + Math.max(1, sh.rows.length),
    cols: W,
  };
}

// Οπλισμός: ένα Excel, ένα φύλλο ανά φίλτρο της καρτέλας. Το πρώτο (όλοι σε δύναμη) με την κεφαλίδα της ΗΚΑΙ και στήλη
// υπογραφής, για να τυπωθεί ως κατάσταση χρέωσης όπλων· τα υπόλοιπα (χωρίς όπλο, άοπλοι με όπλο, ίδιος αριθμός, να
// παραδώσουν) για έλεγχο. Όλα με κεφαλαία.
const WEAPON_W: Record<string, number> = {
  ...ROSTER_W,
  'ΤΥΠΟΣ ΟΠΛΟΥ': 11,
  'ΑΡΙΘΜΟΣ ΟΠΛΟΥ': 16,
  ΟΠΛΟΒΑΣΤΟΣ: 11,
  ΘΕΣΗ: 14,
  'ΕΝΤΟΣ / ΕΚΤΟΣ': 28,
  ΥΠΟΓΡΑΦΗ: 20,
  'ΛΟΓΟΣ ΕΞΟΔΟΥ': 14,
  ΕΞΟΔΟΣ: 17,
  'ΛΟΓΟΣ ΕΙΣΟΔΟΥ': 20,
  ΕΙΣΟΔΟΣ: 17,
};
export async function weaponsBook(s: AppState, d: ISODate): Promise<Made> {
  const { F, Z, al, colWidth, FT } = lookOf(s);
  const wb = newBook(d);
  const marks: MadeSheet[] = [];
  const thin = { style: 'thin' as const };
  const border = { top: thin, left: thin, bottom: thin, right: thin };
  weaponSheets(s, d).forEach((sh, k) => {
    const ws = wb.addWorksheet(sh.name, {
      pageSetup: {
        paperSize: 9,
        orientation: k === 0 ? 'portrait' : 'landscape',
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0,
        margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
      },
    });
    const W = sh.head.length;
    let HEAD = 3;
    let title = ['A1', 'A2'];
    if (k === 0) {
      const T = Math.max(5, s.settings.unit.length + 2);
      HEAD = T + 3;
      title = ['A' + T, 'A' + (T + 1)];
      s.settings.unit.forEach((u, i) => {
        ws.mergeCells(i + 1, 1, i + 1, 5);
        const c = ws.getCell(i + 1, 1);
        c.value = upperOrd(u);
        c.font = FT.unit;
        c.alignment = { horizontal: 'center' };
      });
      ws.mergeCells(1, W - 3, 1, W);
      const dc = ws.getCell(1, W - 3);
      dc.value = upperOrd((s.settings.place ? s.settings.place + ', ' : '') + hkDate(d));
      dc.font = FT.date;
      dc.alignment = { horizontal: 'right' };
      ws.mergeCells(T, 1, T, W);
      const t = ws.getCell(T, 1);
      t.value = upperOrd('ΚΑΤΑΣΤΑΣΗ ΟΠΛΙΣΜΟΥ ' + (s.settings.unitName || '') + ' ΤΗΣ ' + hkDate(d)).replace(/\s+/g, ' ');
      t.font = FT.title;
      t.alignment = { horizontal: 'center' };
      const armed = sh.rows.filter((r) => r[W_NUM]).length;
      ws.mergeCells(T + 1, 1, T + 1, W);
      const n = ws.getCell(T + 1, 1);
      n.value = 'ΔΥΝΑΜΗ: ' + (sh.people ?? sh.rows.length) + ' · ΜΕ ΟΠΛΟ: ' + armed;
      n.font = { name: F, size: Z };
      n.alignment = { horizontal: 'center' };
    } else {
      ws.mergeCells(1, 1, 1, W);
      const t = ws.getCell(1, 1);
      t.value = upperOrd(sh.title + ' · ' + s.settings.unitName);
      t.font = FT.title;
      t.alignment = { horizontal: 'center' };
      ws.mergeCells(2, 1, 2, W);
      const n = ws.getCell(2, 1);
      n.value = upperOrd(sh.note);
      n.font = { name: F, italic: true, size: Math.max(7, Z - 1) };
      n.alignment = { horizontal: 'center' };
    }
    sh.head.forEach((h, i) => {
      const c = ws.getRow(HEAD).getCell(i + 1);
      c.value = h;
      c.font = FT.head;
      c.alignment = { ...al, wrapText: true };
      c.border = border;
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9D9D9' } };
    });
    sh.rows.forEach((r, j) => {
      const row = ws.getRow(HEAD + 1 + j);
      if (k === 0) row.height = Math.max(20, Z * 2);
      r.forEach((v, i) => {
        const c = row.getCell(i + 1);
        c.value = typeof v === 'string' ? upperOrd(v) : v;
        c.font = { ...FT.data, bold: FT.data.bold || sh.head[i] === 'ΑΡΙΘΜΟΣ ΟΠΛΟΥ' };
        c.alignment = al;
        c.border = border;
      });
    });
    if (!sh.rows.length) {
      ws.mergeCells(HEAD + 1, 1, HEAD + 1, W);
      const c = ws.getCell(HEAD + 1, 1);
      c.value = 'ΚΑΝΕΝΑΣ';
      c.alignment = { horizontal: 'center' };
      c.font = { name: F, italic: true, size: Z };
    }
    sh.head.forEach((h, i) => {
      ws.getColumn(i + 1).width = colWidth(
        WEAPON_W[h] || 12,
        h,
        sh.rows.map((r) => r[i]),
        h === 'ΑΡΙΘΜΟΣ ΟΠΛΟΥ',
      );
    });
    ws.views = [{ state: 'frozen', ySplit: HEAD }];
    ws.pageSetup.printTitlesRow = HEAD + ':' + HEAD;
    marks.push({
      sheet: ws.name,
      key: k === 0 ? 'main' : 'rest',
      head: k === 0 ? unitRefs(s) : [],
      date: k === 0 ? [colName(W - 3) + 1] : [],
      title,
      foot: HEAD + Math.max(1, sh.rows.length),
      cols: W,
    });
  });
  const data = await fitBook(Buffer.from(await wb.xlsx.writeBuffer()));
  return { name: fileNameOf(s.settings, 'weapons', d), data, marks };
}

export { imerBook } from './excelImer';

// Ημερήσια Διαταγή για εκτύπωση (Michael, 4/11): η ίδια σελίδα ως Excel, για να ανοίγει στην ίδια προεπισκόπηση εκτύπωσης με
// τα άλλα έντυπα (μέγεθος γραμμάτων, σελίδες, εκτυπωτής). Ίδιες γραμμές με τη σελίδα της οθόνης και με το έτοιμο πρότυπο Word.
export async function hdBook(s: AppState, d: ISODate, t: Record<string, string>, sections: string[]): Promise<Made> {
  const { F, Z } = lookOf(s);
  const wb = newBook(d);
  const ws = wb.addWorksheet('ΗΜΕΡΗΣΙΑ ΔΙΑΤΑΓΗ', {
    pageSetup: {
      paperSize: 9,
      orientation: 'portrait',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 },
    },
  });
  const f = (o: { b?: boolean; u?: boolean; sz?: number } = {}) => ({
    name: F,
    size: o.sz ?? Z,
    bold: !!o.b,
    underline: !!o.u,
  });
  const solid = { style: 'thin' as const };
  const dot = { style: 'dotted' as const };
  // γραμμή: στήλη Α «ΣΥΝΟΠΤΙΚΗ ΠΕΡΙΓΡΑΦΗ» (κενή), B ετικέτα, C «:», D τιμή· ή B:D ενωμένα (επικεφαλίδες, Τμήμα 2/3, υπογραφή)
  let r = 1;
  const cellIn = (
    c: ExcelJS.Cell,
    v: string,
    o: { b?: boolean; u?: boolean; sz?: number; h?: 'left' | 'center' | 'right' } = {},
  ) => {
    c.value = v || null;
    c.font = f(o);
    c.alignment = { horizontal: o.h || 'left', vertical: 'middle', wrapText: true };
  };
  const frame = (row: number, last = false, head = false) => {
    ws.getCell(row, 1).border = {
      left: solid,
      right: solid,
      top: head ? solid : undefined,
      bottom: last || head ? solid : dot,
    };
    for (let c = 2; c <= 4; c++)
      ws.getCell(row, c).border = {
        right: c === 4 ? solid : undefined,
        top: head ? solid : undefined,
        bottom: last || head ? solid : dot,
      };
  };
  // γραμμές που πιάνει ένα κείμενο σε στήλη πλάτους w (με την αναδίπλωση)
  const lines = (v: string, w: number) =>
    Math.max(
      1,
      v
        .split('\n')
        .reduce((a, l) => a + Math.max(1, Math.ceil(widthChars(l, { name: F, sz: Z, b: false }) / (w - 1))), 0),
    );
  const height = (row: number, n: number) => {
    ws.getRow(row).height = Math.max(20, n * (Z + 3) + 6);
  };
  const [WA, WB, WC, WD] = [14, 26, 3, 60];
  const full = (v: string, o: { u?: boolean; h?: 'left' | 'center'; last?: boolean } = {}) => {
    ws.mergeCells(r, 2, r, 4);
    cellIn(ws.getCell(r, 2), v, { u: o.u, h: o.h || 'center' });
    frame(r, o.last);
    height(r, lines(v, WB + WC + WD));
    r++;
  };
  const lab = (a: string, v: string) => {
    cellIn(ws.getCell(r, 2), a);
    cellIn(ws.getCell(r, 3), ':', { h: 'center' });
    cellIn(ws.getCell(r, 4), v);
    frame(r);
    height(r, Math.max(lines(v, WD), lines(a, WB)));
    r++;
  };
  const gap = () => full('');
  const sec = (k: string) => sections.forEach((n, i) => lab(i + 1 + '. ' + n, t[k + (i + 1)]));
  ws.mergeCells(r, 1, r, 4);
  cellIn(ws.getCell(r, 1), 'ΜΟΝΑΔΑ: ' + t['ΜΟΝΑΔΑ'], { b: true });
  r++;
  ws.mergeCells(r, 1, r, 4);
  cellIn(ws.getCell(r, 1), '1ο ΕΓ/68/80', { b: true, h: 'right', sz: Math.max(7, Z - 3) });
  r++;
  ws.mergeCells(r, 1, r, 4);
  cellIn(ws.getCell(r, 1), 'ΗΜΕΡΗΣΙΑ ΔΙΑΤΑΓΗ ΤΗΣ ' + t['ΗΜΕΡΟΜΗΝΙΑ'], { b: true, h: 'center' });
  ws.getRow(r).height = Z * 2 + 6;
  r++;
  const head = r;
  cellIn(ws.getCell(r, 1), 'ΣΥΝΟΠΤΙΚΗ ΠΕΡΙΓΡΑΦΗ', { h: 'center' });
  ws.mergeCells(r, 2, r, 4);
  cellIn(ws.getCell(r, 2), 'ΑΝΑΛΥΤΙΚΗ ΠΕΡΙΓΡΑΦΗ', { h: 'center' });
  frame(r, false, true);
  height(r, 2);
  r++;
  full('ΤΜΗΜΑ 1°', { u: true });
  full('1° ΓΡΑΦΕΙΟ - ΣΤΡΑΤΟΛΟΓΙΑ', { u: true });
  full('ΟΡΓΑΝΑ ΥΠΗΡΕΣΙΑΣ', { u: true, h: 'left' });
  lab('ΑΥΔΜ', t['ΑΥΔΜ']);
  lab('Δ/Ν ' + t['ΙΛΗΣ'], t['ΔΝ']);
  lab(weekOfficer(s.settings), t['ΙΛΧΟΣ']);
  gap();
  full('ΜΕΤΑΒΟΛΕΣ ΑΞΙΩΜΑΤΙΚΩΝ', { u: true, h: 'left' });
  sec('ΑΞ');
  gap();
  full('ΜΕΤΑΒΟΛΕΣ ΟΠΛΙΤΩΝ', { u: true, h: 'left' });
  sec('ΟΠ');
  if (t[FREE_TAG]) full(t[FREE_TAG], { h: 'left' }); // the free line: only when filled
  gap();
  full('ΤΜΗΜΑ 2°', { u: true });
  full('4° ΓΡΑΦΕΙΟ', { u: true });
  full('ΚΑΤΑΛΟΓΙΣΜΟΣ ΔΗΜΟΣΙΟΥ ΥΛΙΚΟΥ ΣΕ ΒΑΡΟΣ ΟΠΛΙΤΩΝ', { u: true });
  full(t['ΤΜΗΜΑ2']);
  gap();
  full('ΤΜΗΜΑ 3°', { u: true });
  full('ΔΙΟΙΚΗΤΙΚΗ ΜΕΡΙΜΝΑ – ΤΡΟΦΟΔΟΣΙΑ', { u: true });
  full('ΜΙΣΘΟΔΟΣΙΑ:', { u: true, h: 'left' });
  full(t['ΤΜΗΜΑ3'], { h: 'left' });
  gap();
  // υπογραφή δεξιά (στη στήλη της τιμής), όπως στη σελίδα
  cellIn(ws.getCell(r, 4), t['ΥΠΟΓΡΑΦΗ'], { h: 'center' });
  frame(r, true);
  height(r, lines(t['ΥΠΟΓΡΑΦΗ'], WD));
  [WA, WB, WC, WD].forEach((w, i) => {
    ws.getColumn(i + 1).width = w;
  });
  ws.pageSetup.printArea = 'A1:D' + r;
  ws.pageSetup.printTitlesRow = head + ':' + head;
  const data = Buffer.from(await wb.xlsx.writeBuffer());
  return {
    name: fileNameOf(s.settings, 'hd', d),
    data,
    marks: [{ sheet: ws.name, key: 'main', head: ['A1'], date: [], title: ['A3'], foot: r, cols: 4 }],
  };
}

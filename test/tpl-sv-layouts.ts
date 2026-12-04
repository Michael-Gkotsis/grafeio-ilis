// biome-ignore-all format: dense test code, kept line for line as in main
// Έντυπα ημερήσιων υπηρεσιών με διάταξη που η εφαρμογή δεν έχει δει (χάρτης προτύπου, Michael 4/12), το καθένα με την αλήθεια του:
// ποιο κελί πρέπει να έχει το άτομο ποιας θέσης. Θέσεις ΣΠΕΝ: ly dy th1-4 op1-4 sk3a sk3b sk4a sk4b mg1-5 tae. Κανένα πραγματικό όνομα.
import ExcelJS from 'exceljs';

export type Part = 'full' | 'last' | 'first' | 'rank';
export interface SeatCell { r: number; c: number; k: string; part: Part }      // r, c από 1· full = ονοματεπώνυμο
export interface SvTpl { name: string; buf: Buffer; sheet: string; truth: SeatCell[]; desc: string }
const rng = (seed: number) => () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const out = async (wb: ExcelJS.Workbook) => Buffer.from(await wb.xlsx.writeBuffer());
const thin = { style: 'thin' as const };
const box = (ws: ExcelJS.Worksheet, r: number, c: number) => { ws.getCell(r, c).border = { top: thin, left: thin, right: thin, bottom: thin }; };
const H = { th: ['14:00-16:00', '16:00-18:00', '18:00-20:00', '20:00-22:00'] };

// ---------------------------------------------------------------- SV1: μία γραμμή ανά θέση, η λέξη της υπηρεσίας σε κάθε γραμμή, ΕΠΩΝΥΜΟ και ΟΝΟΜΑ σε δύο στήλες
export async function sv1(seed: number): Promise<SvTpl> {
  const r = rng(seed); const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('ΥΠΗΡΕΣΙΕΣ');
  const c0 = 1 + Math.floor(r() * 2); let rr = 4 + Math.floor(r() * 3);
  ws.getCell(1, c0).value = '2ος ΛΟΧΟΣ'; ws.getCell(2, c0).value = 'ΥΠΗΡΕΣΙΕΣ ΛΟΧΟΥ ΤΗΣ 01-01-2026';
  ['Α/Α', 'ΥΠΗΡΕΣΙΑ', 'ΩΡΕΣ', 'ΒΑΘΜΟΣ', 'ΕΠΩΝΥΜΟ', 'ΟΝΟΜΑ', 'ΥΠΟΓΡΑΦΗ'].forEach((t, j) => { ws.getCell(rr, c0 + j).value = t; }); rr++;
  const seats: [string, string, string][] = [['ΛΟΧΙΑΣ ΥΠΗΡΕΣΙΑΣ', '24ΩΡΟ', 'ly'], ['ΔΕΚΑΝΕΑΣ ΥΠΗΡΕΣΙΑΣ', '24ΩΡΟ', 'dy'],
    ...[1, 2, 3, 4].map(i => ['ΘΑΛΑΜΟΦΥΛΑΚΑΣ', H.th[i - 1], 'th' + i] as [string, string, string]), ...[1, 2, 3, 4].map(i => ['ΟΠΛΟΦΥΛΑΚΑΣ', H.th[i - 1], 'op' + i] as [string, string, string]),
    ['ΣΚΟΠΟΣ Νο3', '18:00-20:00', 'sk3a'], ['ΣΚΟΠΟΣ Νο3', '18:00-20:00', 'sk3b'], ['ΣΚΟΠΟΣ Νο4', '20:00-22:00', 'sk4a'], ['ΣΚΟΠΟΣ Νο4', '20:00-22:00', 'sk4b'],
    ...[1, 2, 3, 4, 5].map(i => ['ΜΑΓΕΙΡΕΙΑ', 'ΗΜΕΡΑ', 'mg' + i] as [string, string, string]), ['Τ.Α.Ε.', '', 'tae']];
  const truth: SeatCell[] = [];
  seats.forEach(([svc, hrs, k], i) => {
    ws.getCell(rr, c0).value = i + 1; ws.getCell(rr, c0 + 1).value = svc; ws.getCell(rr, c0 + 2).value = hrs;
    for (let j = 3; j <= 6; j++) box(ws, rr, c0 + j);
    truth.push({ r: rr, c: c0 + 3, k, part: 'rank' }, { r: rr, c: c0 + 4, k, part: 'last' }, { r: rr, c: c0 + 5, k, part: 'first' }); rr++;
  });
  ws.getCell(rr + 2, c0 + 4).value = 'Ο'; ws.getCell(rr + 3, c0 + 4).value = 'ΔΙΟΙΚΗΤΗΣ ΛΟΧΟΥ';
  return { name: 'SV1 μία γραμμή ανά θέση, ΕΠΩΝΥΜΟ και ΟΝΟΜΑ χωριστά', buf: await out(wb), sheet: 'ΥΠΗΡΕΣΙΕΣ', truth, desc: 'one row per seat, the service word on every row, last and first name in two columns' };
}

// ---------------------------------------------------------------- SV2: οι υπηρεσίες κάτω, τα νούμερα (1ο..) δεξιά· τα ονόματα στα κελιά
export async function sv2(seed: number): Promise<SvTpl> {
  const r = rng(seed); const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('ΦΡΟΥΡΑ');
  const c0 = 1 + Math.floor(r() * 2); let rr = 3 + Math.floor(r() * 3);
  ws.getCell(1, c0).value = 'ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ ΤΗΣ 01/01/2026';
  const truth: SeatCell[] = [];
  ws.getCell(rr, c0).value = 'Λ/Υ:'; truth.push({ r: rr, c: c0 + 1, k: 'ly', part: 'full' }); ws.getCell(rr, c0 + 3).value = 'Δ/Υ:'; truth.push({ r: rr, c: c0 + 4, k: 'dy', part: 'full' }); rr += 2;
  ws.getCell(rr, c0).value = 'ΥΠΗΡΕΣΙΑ'; ['1ο ΝΟΥΜΕΡΟ', '2ο ΝΟΥΜΕΡΟ', '3ο ΝΟΥΜΕΡΟ', '4ο ΝΟΥΜΕΡΟ'].forEach((t, j) => { ws.getCell(rr, c0 + 1 + j).value = t; }); rr++;
  ws.getCell(rr, c0).value = 'ΩΡΕΣ'; H.th.forEach((t, j) => { ws.getCell(rr, c0 + 1 + j).value = t; }); rr++;
  for (const [t, id] of [['ΘΑΛΑΜΟΦΥΛΑΚΕΣ', 'th'], ['ΟΠΛΟΦΥΛΑΚΕΣ', 'op']]) { ws.getCell(rr, c0).value = t; for (let j = 0; j < 4; j++) { box(ws, rr, c0 + 1 + j); truth.push({ r: rr, c: c0 + 1 + j, k: id + (j + 1), part: 'full' }); } rr++; }
  rr++;
  ws.getCell(rr, c0).value = 'ΣΚΟΠΙΕΣ'; ws.getCell(rr, c0 + 1).value = 'Α΄ ΣΚΟΠΟΣ'; ws.getCell(rr, c0 + 2).value = 'Β΄ ΣΚΟΠΟΣ'; rr++;
  for (const n of [3, 4]) { ws.getCell(rr, c0).value = 'ΣΚΟΠΙΑ Νο' + n; truth.push({ r: rr, c: c0 + 1, k: 'sk' + n + 'a', part: 'full' }, { r: rr, c: c0 + 2, k: 'sk' + n + 'b', part: 'full' }); box(ws, rr, c0 + 1); box(ws, rr, c0 + 2); rr++; }
  rr++;
  ws.getCell(rr, c0).value = 'ΜΑΓΕΙΡΕΙΑ'; rr++;
  for (let i = 1; i <= 5; i++) { ws.getCell(rr, c0).value = i; ws.mergeCells(rr, c0 + 1, rr, c0 + 3); box(ws, rr, c0 + 1); truth.push({ r: rr, c: c0 + 1, k: 'mg' + i, part: 'full' }); rr++; }
  ws.getCell(rr, c0).value = 'ΤΑΕ:'; truth.push({ r: rr, c: c0 + 1, k: 'tae', part: 'full' });
  return { name: 'SV2 υπηρεσίες κάτω, νούμερα δεξιά (πλέγμα)', buf: await out(wb), sheet: 'ΦΡΟΥΡΑ', truth, desc: 'a grid: one row per service, one column per number (1ο, 2ο…); Λ/Υ and Δ/Υ on one line' };
}

// ---------------------------------------------------------------- SV3: πίνακες δίπλα δίπλα όπως το έντυπο της εφαρμογής, με λέξεις της μονάδας
export async function sv3(seed: number): Promise<SvTpl> {
  const r = rng(seed); const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('ΗΜΕΡΗΣΙΑ');
  let rr = 3 + Math.floor(r() * 3);
  ws.getCell(1, 1).value = 'ΗΜΕΡΗΣΙΑ ΔΙΑΤΑΓΗ ΥΠΗΡΕΣΙΩΝ ΤΗΣ 01/01/26';
  const truth: SeatCell[] = [];
  ws.getCell(rr, 1).value = 'ΥΠΑΞΙΩΜΑΤΙΚΟΣ ΥΠΗΡΕΣΙΑΣ:'; ws.mergeCells(rr, 3, rr, 5); truth.push({ r: rr, c: 3, k: 'ly', part: 'full' }); rr++;
  ws.getCell(rr, 1).value = 'ΒΟΗΘΟΣ ΥΠΑΞΙΩΜΑΤΙΚΟΥ ΥΠΗΡΕΣΙΑΣ:'; ws.mergeCells(rr, 3, rr, 5); truth.push({ r: rr, c: 3, k: 'dy', part: 'full' }); rr += 2;
  const table = (c0: number, title: string, ks: string[], hours: boolean) => {
    ws.getCell(rr, c0).value = 'Α/Α'; ws.getCell(rr, c0 + 1).value = title; if (hours) ws.getCell(rr, c0 + 2).value = 'ΩΡΑΡΙΟ';
    ks.forEach((k, i) => { ws.getCell(rr + 1 + i, c0).value = i + 1; box(ws, rr + 1 + i, c0 + 1); if (hours) ws.getCell(rr + 1 + i, c0 + 2).value = H.th[i % 4]; truth.push({ r: rr + 1 + i, c: c0 + 1, k, part: 'full' }); });
  };
  table(1, 'ΥΠΗΡΕΣΙΑ ΘΑΛΑΜΩΝ', ['th1', 'th2', 'th3', 'th4'], true); table(5, 'ΦΥΛΑΞΗ ΟΠΛΙΣΜΟΥ', ['op1', 'op2', 'op3', 'op4'], true); table(9, 'ΦΥΛΑΚΙΑ', ['sk3a', 'sk3b', 'sk4a', 'sk4b'], true); rr += 7;
  table(1, 'ΕΣΤΙΑΤΟΡΙΟ', ['mg1', 'mg2', 'mg3', 'mg4', 'mg5'], false); table(5, 'ΟΜΑΔΑ ΕΤΟΙΜΟΤΗΤΑΣ', ['tae'], false);
  return { name: 'SV3 πίνακες δίπλα δίπλα με λέξεις της μονάδας', buf: await out(wb), sheet: 'ΗΜΕΡΗΣΙΑ', truth, desc: 'tables side by side like the app\'s own form, but the words are the unit\'s (ΥΠΗΡΕΣΙΑ ΘΑΛΑΜΩΝ, ΕΣΤΙΑΤΟΡΙΟ, ΦΥΛΑΚΙΑ)' };
}

// ---------------------------------------------------------------- SV4: γραμμές «λέξη: 1. όνομα 2. όνομα …»
export async function sv4(seed: number): Promise<SvTpl> {
  const r = rng(seed); const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('ΥΠΗΡΕΣΙΕΣ');
  let rr = 3 + Math.floor(r() * 3); const c0 = 1 + Math.floor(r() * 2);
  ws.getCell(1, c0).value = 'ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ ΤΗΝ 01/01/2026';
  const truth: SeatCell[] = [];
  ws.getCell(rr, c0).value = 'ΛΟΧΙΑΣ ΥΠΗΡΕΣΙΑΣ:'; truth.push({ r: rr, c: c0 + 1, k: 'ly', part: 'full' }); ws.getCell(rr, c0 + 4).value = 'ΔΕΚΑΝΕΑΣ ΥΠΗΡΕΣΙΑΣ:'; truth.push({ r: rr, c: c0 + 5, k: 'dy', part: 'full' }); rr += 2;
  const line = (label: string, ks: string[]) => {
    ws.getCell(rr, c0).value = label + ':';
    ks.forEach((k, i) => { const cc = c0 + 1 + (i % 4) * 2; const r2 = rr + Math.floor(i / 4); ws.getCell(r2, cc).value = (i + 1) + '.'; truth.push({ r: r2, c: cc + 1, k, part: 'full' }); });
    rr += Math.ceil(ks.length / 4) + 1;
  };
  line('ΘΑΛΑΜΟΦΥΛΑΚΕΣ', ['th1', 'th2', 'th3', 'th4']); line('ΟΠΛΟΦΥΛΑΚΕΣ', ['op1', 'op2', 'op3', 'op4']); line('ΣΚΟΠΟΙ', ['sk3a', 'sk3b', 'sk4a', 'sk4b']); line('ΜΑΓΕΙΡΕΙΑ', ['mg1', 'mg2', 'mg3', 'mg4', 'mg5']); line('ΤΑΕ', ['tae']);
  return { name: 'SV4 γραμμές «λέξη: 1. όνομα 2. όνομα»', buf: await out(wb), sheet: 'ΥΠΗΡΕΣΙΕΣ', truth, desc: 'each service is one line: the word, then the numbered names across the line' };
}

// ---------------------------------------------------------------- SV5: δύο λίστες δίπλα δίπλα στη σελίδα, η καθεμία «ΒΑΘΜΟΣ | ΟΝΟΜΑΤΕΠΩΝΥΜΟ»
export async function sv5(seed: number): Promise<SvTpl> {
  const r = rng(seed); const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('ΚΥ');
  const r0 = 4 + Math.floor(r() * 3);
  ws.getCell(1, 1).value = 'ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ ΤΗΣ 01/01/2026';
  const truth: SeatCell[] = [];
  const list = (c0: number, blocks: [string, string[]][]) => {
    let rr = r0; ['ΥΠΗΡΕΣΙΑ', 'ΝΟ', 'ΒΑΘΜΟΣ', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ'].forEach((t, j) => { ws.getCell(rr, c0 + j).value = t; }); rr++;
    for (const [label, ks] of blocks) { ks.forEach((k, i) => { if (i === 0) ws.getCell(rr, c0).value = label; ws.getCell(rr, c0 + 1).value = (i + 1) + 'ο'; box(ws, rr, c0 + 2); box(ws, rr, c0 + 3); truth.push({ r: rr, c: c0 + 2, k, part: 'rank' }, { r: rr, c: c0 + 3, k, part: 'full' }); rr++; }); rr++; }
  };
  list(1, [['Λ/Υ', ['ly']], ['Δ/Υ', ['dy']], ['ΘΑΛΑΜΟΦΥΛΑΚΕΣ', ['th1', 'th2', 'th3', 'th4']], ['ΟΠΛΟΦΥΛΑΚΕΣ', ['op1', 'op2', 'op3', 'op4']]]);
  list(6, [['ΜΑΓΕΙΡΕΙΑ', ['mg1', 'mg2', 'mg3', 'mg4', 'mg5']], ['ΣΚΟΠΟΙ', ['sk3a', 'sk3b', 'sk4a', 'sk4b']], ['ΤΑΕ', ['tae']]]);
  return { name: 'SV5 δύο λίστες δίπλα δίπλα στη σελίδα', buf: await out(wb), sheet: 'ΚΥ', truth, desc: 'the list shape the app knows (ΥΠΗΡΕΣΙΑ, ΝΟ, ΒΑΘΜΟΣ, ΟΝΟΜΑΤΕΠΩΝΥΜΟ), but two of them side by side' };
}

// ---------------------------------------------------------------- SV6: η λίστα που ξέρει η εφαρμογή, με επικεφαλίδα «ΕΠΩΝΥΜΟ - ΟΝΟΜΑ» και τη λέξη της υπηρεσίας σε ζώνη όλου του πλάτους
export async function sv6(seed: number): Promise<SvTpl> {
  const r = rng(seed); const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('ΚΥ 1');
  let rr = 4 + Math.floor(r() * 3);
  ws.getCell(1, 1).value = 'ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ ΤΗΣ 01/01/2026';
  ['Α/Α', 'ΒΑΘΜΟΣ', 'ΕΠΩΝΥΜΟ - ΟΝΟΜΑ', 'ΩΡΕΣ', 'ΠΑΡΑΤΗΡΗΣΕΙΣ'].forEach((t, j) => { ws.getCell(rr, 1 + j).value = t; }); rr++;
  const truth: SeatCell[] = [];
  const band = (label: string, ks: string[]) => {
    ws.getCell(rr, 1).value = label; ws.mergeCells(rr, 1, rr, 5); ws.getCell(rr, 1).alignment = { horizontal: 'center' }; rr++;
    ks.forEach((k, i) => { ws.getCell(rr, 1).value = i + 1; box(ws, rr, 2); box(ws, rr, 3); ws.getCell(rr, 4).value = H.th[i % 4]; truth.push({ r: rr, c: 2, k, part: 'rank' }, { r: rr, c: 3, k, part: 'full' }); rr++; });
  };
  band('ΛΟΧΙΑΣ ΥΠΗΡΕΣΙΑΣ', ['ly']); band('ΔΕΚΑΝΕΑΣ ΥΠΗΡΕΣΙΑΣ', ['dy']); band('ΘΑΛΑΜΟΦΥΛΑΚΕΣ', ['th1', 'th2', 'th3', 'th4']); band('ΟΠΛΟΦΥΛΑΚΕΣ', ['op1', 'op2', 'op3', 'op4']); band('ΣΚΟΠΟΙ', ['sk3a', 'sk3b', 'sk4a', 'sk4b']); band('ΜΑΓΕΙΡΕΙΑ', ['mg1', 'mg2', 'mg3', 'mg4', 'mg5']); band('ΤΑΕ', ['tae']);
  return { name: 'SV6 λίστα με ζώνη τίτλου ανά υπηρεσία', buf: await out(wb), sheet: 'ΚΥ 1', truth, desc: 'a list; each service starts with a full-width title band; the name header says «ΕΠΩΝΥΜΟ - ΟΝΟΜΑ»' };
}

// ---------------------------------------------------------------- SV7: ακριβώς η λίστα για την οποία φτιάχτηκε η εφαρμογή (έλεγχος)
export async function sv7(seed: number): Promise<SvTpl> {
  const r = rng(seed); const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('ΚΥ 1');
  let rr = 4 + Math.floor(r() * 3);
  ws.getCell(1, 1).value = 'ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ ΤΗΣ 01/01/2026';
  ['ΥΠΗΡΕΣΙΑ', 'ΝΟ', 'ΩΡΕΣ', 'ΒΑΘΜΟΣ', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ'].forEach((t, j) => { ws.getCell(rr, 1 + j).value = t; }); rr++;
  const truth: SeatCell[] = [];
  for (const [label, ks] of [['Λ/Υ', ['ly']], ['Δ/Υ', ['dy']], ['ΘΑΛΑΜΟΦΥΛΑΚΕΣ', ['th1', 'th2', 'th3', 'th4']], ['ΟΠΛΟΦΥΛΑΚΕΣ', ['op1', 'op2', 'op3', 'op4']], ['ΣΚΟΠΟΙ', ['sk3a', 'sk3b', 'sk4a', 'sk4b']], ['ΜΑΓΕΙΡΕΙΑ', ['mg1', 'mg2', 'mg3', 'mg4', 'mg5']], ['ΤΑΕ', ['tae']]] as [string, string[]][]) {
    ks.forEach((k, i) => { if (i === 0) ws.getCell(rr, 1).value = label; if (ks.length > 1) ws.getCell(rr, 2).value = (i + 1) + 'ο'; ws.getCell(rr, 3).value = H.th[i % 4]; box(ws, rr, 4); box(ws, rr, 5); truth.push({ r: rr, c: 4, k, part: 'rank' }, { r: rr, c: 5, k, part: 'full' }); rr++; });
  }
  ws.getCell(rr + 2, 4).value = 'Ο'; ws.getCell(rr + 3, 4).value = 'ΔΙΟΙΚΗΤΗΣ';
  return { name: 'SV7 η λίστα που ξέρει η εφαρμογή (έλεγχος)', buf: await out(wb), sheet: 'ΚΥ 1', truth, desc: 'control: the list shape the app was built for' };
}

export const SV_LAYOUTS = [sv1, sv2, sv3, sv4, sv5, sv6, sv7];

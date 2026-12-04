// biome-ignore-all format: dense test code, kept line for line as in main
// Έντυπα ΗΚΑΙ με διάταξη που η εφαρμογή δεν έχει δει (χάρτης προτύπου, Michael 4/12), το καθένα με την αλήθεια του:
// ποιο κελί πρέπει να έχει ποιο πλήθος. Λέξεις που θα έγραφε μια μονάδα· κανένα πραγματικό όνομα. Ο σπόρος μετακινεί τον πίνακα.
import ExcelJS from 'exceljs';

export interface TruthCell { sheet: string; r: number; c: number; rows: string[]; col: string; note?: string }   // r, c από 1· rows: κλειδιά γραμμών της ΗΚΑΙ· col: 'placed' | 'attached' | 'n' | 'ka+an' … | 'EMPTY' (πρέπει να μείνει άδειο)
export interface HkTpl { name: string; buf: Buffer; front: string; truth: TruthCell[]; desc: string }

export const R = {
  EPIL: 'Επίλαρχοι', IL: 'Ίλαρχοι', ANTH: 'Ανθυπίλαρχοι-Ανθλγοι', ANST: 'Ανθυπασπιστές', DEA: 'ΔΕΑ', ALX: 'Αρχιλοχίες', EPX: 'Επιλοχίες', LX: 'Λοχίες', DN: 'Δεκανείς', EPOP: 'ΕΠΟΠ Στρατιώτης', OBA: 'ΟΒΑ Στρατιώτης', STR: 'Στρατιώτες'
};
const ALL = Object.values(R);
const rng = (seed: number) => () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const L = (n: number) => { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
const thin = { style: 'thin' as const };
const box = (ws: ExcelJS.Worksheet, r: number, c: number) => { ws.getCell(r, c).border = { top: thin, left: thin, right: thin, bottom: thin }; };
const out = async (wb: ExcelJS.Workbook) => Buffer.from(await wb.xlsx.writeBuffer());

// ---------------------------------------------------------------- HK1: συνήθης φορά, συντομογραφίες, επικεφαλίδες 2 επιπέδων, οι βαθμοί όχι στη στήλη A
export async function hk1(seed: number, o: { extra?: boolean; sheet?: string } = {}): Promise<HkTpl> {
  const SH = o.sheet || 'ΑΝΑΦΟΡΑ';
  const r = rng(seed); const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet(SH); const back = wb.addWorksheet('ΠΙΣΩ');
  const r0 = 6 + Math.floor(r() * 4), c0 = 2 + Math.floor(r() * 2);     // πάνω αριστερά του πίνακα
  ws.mergeCells(2, c0, 2, c0 + 14); ws.getCell(2, c0).value = 'ΚΑΤΑΣΤΑΣΗ ΗΜΕΡΗΣΙΑΣ ΑΝΑΦΟΡΑΣ 3ης ΙΛΗΣ ΤΗΣ 01/01/26';
  ws.getCell(3, c0).value = 'ΣΤΡΑΤΟΠΕΔΟ «ΠΑΡΑΔΕΙΓΜΑ»';
  const rows: [string, string[]][] = [['Επχοι', [R.EPIL]], ['Ιλχοι', [R.IL]], ['Υπιλχοι - Ανθιλχοι', [R.ANTH]], ['Ανθστές', [R.ANST]], ['ΔΕΑ', [R.DEA]], ['Αλχίες', [R.ALX]], ['Επχίες', [R.EPX]], ['Λχίες', [R.LX]], ['Δνείς', [R.DN]], ['ΕΠ.ΟΠ.', [R.EPOP]], ['Ο.Β.Α.', [R.OBA]], ['Οπλίτες', [R.STR]]];
  const groups: [string, [string, string][]][] = [
    ['ΔΥΝΑΜΗ', [['ΟΡΓΑΝΙΚΗ', 'placed'], ['ΠΡΟΣΚ.', 'attached'], ['ΣΥΝ.', '=sum']]],
    ['ΚΩΛΥΟΜΕΝΟΙ', [['ΥΠΗΡ.', 'yp'], ['ΕΛ. ΥΠΗΡ.', 'ey'], ...(o.extra ? [['ΓΡΑΦΕΙΑ', 'EMPTY'] as [string, string]] : []), ['ΤΙΜΩΡ.', 'tim'], ['ΜΑΓΕΙΡ.', 'mag'], ['ΣΥΝ.', '=sum']]],
    ['ΑΠΟΝΤΕΣ', [['ΚΑΝ. ΑΔ.', 'ka'], ['ΑΝΑΡ. ΑΔ.', 'an'], ['ΕΙΔ. ΑΔ.', 'eid'], ['ΝΟΣΟΚ.', 'nos'], ['ΑΠΟΣΠ.', 'ekp+allh'], ['ΣΥΝ.', '=sum']]],
    ['ΠΑΡΟΝΤΕΣ', [['', '=pres']]]
  ];
  ws.getCell(r0, c0).value = 'Α/Α'; ws.mergeCells(r0, c0, r0 + 1, c0); ws.getCell(r0, c0 + 1).value = 'ΒΑΘΜΟΙ'; ws.mergeCells(r0, c0 + 1, r0 + 1, c0 + 1);
  let c = c0 + 2; const colAt: { c: number; spec: string; g: number }[] = [];
  groups.forEach(([g, subs], gi) => {
    ws.getCell(r0, c).value = g;
    if (subs.length > 1) ws.mergeCells(r0, c, r0, c + subs.length - 1); else ws.mergeCells(r0, c, r0 + 1, c);
    for (const [t, spec] of subs) { if (t) { ws.getCell(r0 + 1, c).value = t; ws.getCell(r0 + 1, c).alignment = { textRotation: 90 }; } colAt.push({ c, spec, g: gi }); c++; }
  });
  const truth: TruthCell[] = [];
  rows.forEach(([label, keys], i) => {
    const rr = r0 + 2 + i; ws.getCell(rr, c0).value = i + 1; ws.getCell(rr, c0 + 1).value = label;
    for (const x of colAt) {
      box(ws, rr, x.c);
      if (x.spec === '=sum') { const mine = colAt.filter(y => y.g === x.g && y.spec[0] !== '='); ws.getCell(rr, x.c).value = { formula: 'SUM(' + L(mine[0].c) + rr + ':' + L(mine[mine.length - 1].c) + rr + ')', result: 0 }; }
      else if (x.spec === '=pres') { const s = colAt.filter(y => y.spec === '=sum'); ws.getCell(rr, x.c).value = { formula: L(s[0].c) + rr + '-' + L(s[1].c) + rr + '-' + L(s[2].c) + rr, result: 0 }; }
      else truth.push({ sheet: SH, r: rr, c: x.c, rows: keys, col: x.spec });
    }
  });
  const tr = r0 + 2 + rows.length; ws.getCell(tr, c0 + 1).value = 'ΓΕΝΙΚΟ ΣΥΝΟΛΟ';
  for (const x of colAt) ws.getCell(tr, x.c).value = { formula: 'SUM(' + L(x.c) + (r0 + 2) + ':' + L(x.c) + (tr - 1) + ')', result: 0 };
  ws.getCell(tr + 3, c0 + 10).value = 'Ο'; ws.getCell(tr + 4, c0 + 10).value = 'ΔΙΟΙΚΗΤΗΣ';
  back.getCell('A1').value = 'ΠΑΡΑΤΗΡΗΣΕΙΣ';
  return { name: 'HK1 συντομογραφίες, 2 επίπεδα', buf: await out(wb), front: SH, truth, desc: 'usual orientation, short words (ΚΑΝ. ΑΔ., ΝΟΣΟΚ.), groups with merged heads, labels in column ' + L(c0 + 1) + ', table at row ' + r0 };
}

// ---------------------------------------------------------------- HK2: ανάποδο (οι βαθμοί στις στήλες, οι καταστάσεις στις γραμμές)
export async function hk2(seed: number): Promise<HkTpl> {
  const r = rng(seed); const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('ΔΥΝΑΜΗ');
  const r0 = 5 + Math.floor(r() * 3), c0 = 1 + Math.floor(r() * 2);
  ws.getCell(2, c0).value = 'ΗΜΕΡΗΣΙΑ ΚΑΤΑΣΤΑΣΗ ΔΥΝΑΜΕΩΣ'; ws.getCell(3, c0).value = 'Ημερομηνία:'; ws.getCell(3, c0 + 1).value = new Date(Date.UTC(2026, 0, 1));
  const cols: [string, string[]][] = [['ΑΞΚΟΙ', [R.EPIL, R.IL, R.ANTH]], ['ΑΝΘΣΤΕΣ', [R.ANST]], ['ΔΕΑ', [R.DEA]], ['ΑΛΧΙΕΣ', [R.ALX]], ['ΕΠΧΙΕΣ', [R.EPX]], ['ΛΧΙΕΣ', [R.LX]], ['ΔΝΕΙΣ', [R.DN]], ['ΕΠΟΠ', [R.EPOP]], ['ΟΒΑ', [R.OBA]], ['ΣΤΡΤΕΣ', [R.STR]]];
  const lines: [string, string][] = [['ΟΡΓΑΝΙΚΗ ΔΥΝΑΜΗ', 'placed'], ['ΠΡΟΣΚΟΛΛΗΜΕΝΟΙ', 'attached'], ['ΣΥΝΟΛΟ ΔΥΝΑΜΗΣ', '=f:0-1'], ['ΣΕ ΥΠΗΡΕΣΙΑ', 'yp'], ['ΕΛΕΥΘΕΡΟΙ ΥΠΗΡΕΣΙΑΣ', 'ey'], ['ΤΙΜΩΡΗΜΕΝΟΙ', 'tim'], ['ΜΑΓΕΙΡΕΙΑ', 'mag'], ['ΚΑΝΟΝΙΚΗ ΑΔΕΙΑ', 'ka'], ['ΑΝΑΡΡΩΤΙΚΗ ΑΔΕΙΑ', 'an'], ['ΕΙΔΙΚΗ ΑΔΕΙΑ', 'eid'], ['ΝΟΣΟΚΟΜΕΙΟ', 'nos'], ['ΑΠΟΣΠΑΣΜΕΝΟΙ', 'ekp+allh'], ['ΣΥΝΟΛΟ ΑΠΟΝΤΩΝ', '=f:7-11']];
  ws.getCell(r0, c0).value = 'ΚΑΤΗΓΟΡΙΑ'; cols.forEach(([t], i) => { ws.getCell(r0, c0 + 1 + i).value = t; }); ws.getCell(r0, c0 + 1 + cols.length).value = 'ΣΥΝΟΛΟ';
  const truth: TruthCell[] = [];
  lines.forEach(([t, spec], i) => {
    const rr = r0 + 1 + i; ws.getCell(rr, c0).value = t;
    cols.forEach(([, keys], j) => {
      const cc = c0 + 1 + j; box(ws, rr, cc);
      if (spec.startsWith('=f:')) { const [a, b] = spec.slice(3).split('-').map(Number); ws.getCell(rr, cc).value = { formula: 'SUM(' + L(cc) + (r0 + 1 + a) + ':' + L(cc) + (r0 + 1 + b) + ')', result: 0 }; }
      else truth.push({ sheet: 'ΔΥΝΑΜΗ', r: rr, c: cc, rows: keys, col: spec });
    });
    ws.getCell(rr, c0 + 1 + cols.length).value = { formula: 'SUM(' + L(c0 + 1) + rr + ':' + L(c0 + cols.length) + rr + ')', result: 0 };
  });
  return { name: 'HK2 ανάποδο (βαθμοί στις στήλες)', buf: await out(wb), front: 'ΔΥΝΑΜΗ', truth, desc: 'ranks are the columns, states are the rows; officers in one column' };
}

// ---------------------------------------------------------------- HK3: δύο πίνακες σε ένα φύλλο (στελέχη πάνω, οπλίτες κάτω) με άλλες στήλες
export async function hk3(seed: number): Promise<HkTpl> {
  const r = rng(seed); const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('ΗΚΑΙ');
  const c0 = 1 + Math.floor(r() * 2); let rr = 4 + Math.floor(r() * 3);
  ws.getCell(1, c0).value = 'ΗΜΕΡΗΣΙΑ ΑΝΑΦΟΡΑ ΙΛΗΣ'; ws.getCell(2, c0).value = 'της  /  /';
  const truth: TruthCell[] = [];
  const table = (title: string, rows: [string, string[]][], cols: [string, string][]) => {
    ws.getCell(rr, c0).value = title; ws.mergeCells(rr, c0, rr, c0 + cols.length); rr++;
    ws.getCell(rr, c0).value = 'ΒΑΘΜΟΣ'; cols.forEach(([t], j) => { ws.getCell(rr, c0 + 1 + j).value = t; }); rr++;
    const first = rr;
    for (const [label, keys] of rows) {
      ws.getCell(rr, c0).value = label;
      cols.forEach(([, spec], j) => {
        const cc = c0 + 1 + j; box(ws, rr, cc);
        if (spec === '=row') ws.getCell(rr, cc).value = { formula: 'SUM(' + L(c0 + 2) + rr + ':' + L(cc - 1) + rr + ')', result: 0 };
        else truth.push({ sheet: 'ΗΚΑΙ', r: rr, c: cc, rows: keys, col: spec });
      });
      rr++;
    }
    ws.getCell(rr, c0).value = 'ΣΥΝΟΛΟ'; cols.forEach((_, j) => { const cc = c0 + 1 + j; ws.getCell(rr, cc).value = { formula: 'SUM(' + L(cc) + first + ':' + L(cc) + (rr - 1) + ')', result: 0 }; });
    rr += 2 + Math.floor(r() * 2);
  };
  table('Α. ΣΤΕΛΕΧΗ', [['Επίλαρχος', [R.EPIL]], ['Ίλαρχοι', [R.IL]], ['Υπίλαρχοι', [R.ANTH]], ['Ανθυπασπιστές', [R.ANST]], ['Αρχιλοχίες', [R.ALX]], ['Επιλοχίες', [R.EPX]], ['Λοχίες', [R.LX]]],
    [['ΔΥΝΑΜΗ', 'n'], ['ΥΠΗΡΕΣΙΑ', 'yp'], ['ΑΔΕΙΑ', 'ka+eid'], ['ΑΣΘΕΝΕΙΣ', 'an+nos'], ['ΑΠΟΣΠΑΣΗ', 'ekp+allh'], ['ΜΗ ΠΑΡΟΝΤΕΣ', '=row']]);
  table('Β. ΟΠΛΙΤΕΣ', [['ΔΕΑ', [R.DEA]], ['Δεκανείς', [R.DN]], ['ΕΠΟΠ', [R.EPOP]], ['ΟΒΑ', [R.OBA]], ['Στρατιώτες', [R.STR]]],
    [['ΔΥΝΑΜΗ', 'n'], ['ΦΡΟΥΡΑ', 'yp'], ['ΜΑΓΕΙΡΕΙΑ', 'mag'], ['Ε.Υ.', 'ey'], ['ΚΡΑΤΗΤΗΡΙΟ', 'tim'], ['ΑΔΕΙΑ', 'ka+eid'], ['ΑΝΑΡΡΩΤΙΚΗ', 'an'], ['ΝΟΣΟΚΟΜΕΙΟ', 'nos'], ['ΜΗ ΠΑΡΟΝΤΕΣ', '=row']]);
  return { name: 'HK3 δύο πίνακες (στελέχη / οπλίτες)', buf: await out(wb), front: 'ΗΚΑΙ', truth, desc: 'two tables on one sheet with different columns; merged leave columns (ΑΔΕΙΑ = κανονική + ειδική)' };
}

// ---------------------------------------------------------------- HK4: φόρμα «ετικέτα: αριθμός», χωρίς πίνακα
export async function hk4(seed: number): Promise<HkTpl> {
  const r = rng(seed); const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('ΑΝΑΦΟΡΑ');
  const c0 = 1 + Math.floor(r() * 2); const r0 = 5 + Math.floor(r() * 3);
  ws.getCell(2, c0).value = 'ΗΜΕΡΗΣΙΑ ΑΝΑΦΟΡΑ ΟΥΛΑΜΟΥ ΔΙΟΙΚΗΣΕΩΣ'; ws.getCell(3, c0).value = 'ΗΜΕΡΟΜΗΝΙΑ:';
  const left: [string, string, string[]][] = [['ΔΥΝΑΜΗ ΣΤΕΛΕΧΩΝ:', 'n', [R.EPIL, R.IL, R.ANTH, R.ANST, R.ALX, R.EPX, R.LX]], ['ΔΥΝΑΜΗ ΟΠΛΙΤΩΝ:', 'n', [R.DEA, R.DN, R.EPOP, R.OBA, R.STR]], ['ΣΕ ΥΠΗΡΕΣΙΑ:', 'yp', ALL], ['ΕΛΕΥΘΕΡΟΙ ΥΠΗΡΕΣΙΑΣ:', 'ey', ALL], ['ΤΙΜΩΡΗΜΕΝΟΙ:', 'tim', ALL]];
  const right: [string, string, string[]][] = [['ΚΑΝΟΝΙΚΗ ΑΔΕΙΑ:', 'ka', ALL], ['ΑΝΑΡΡΩΤΙΚΗ ΑΔΕΙΑ:', 'an', ALL], ['ΕΙΔΙΚΗ ΑΔΕΙΑ:', 'eid', ALL], ['ΝΟΣΟΚΟΜΕΙΟ:', 'nos', ALL], ['ΑΠΟΣΠΑΣΜΕΝΟΙ:', 'ekp+allh', ALL]];
  const truth: TruthCell[] = [];
  left.forEach(([t, spec, keys], i) => { ws.getCell(r0 + i, c0).value = t; box(ws, r0 + i, c0 + 2); truth.push({ sheet: 'ΑΝΑΦΟΡΑ', r: r0 + i, c: c0 + 2, rows: keys, col: spec }); });
  right.forEach(([t, spec, keys], i) => { ws.getCell(r0 + i, c0 + 4).value = t; box(ws, r0 + i, c0 + 6); truth.push({ sheet: 'ΑΝΑΦΟΡΑ', r: r0 + i, c: c0 + 6, rows: keys, col: spec }); });
  const lr = r0 + 7; ws.getCell(lr, c0).value = 'ΟΝΟΜΑΣΤΙΚΗ ΚΑΤΑΣΤΑΣΗ ΑΠΟΝΤΩΝ';
  ['Α/Α', 'ΒΑΘΜΟΣ', 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ', 'ΑΙΤΙΑ', 'ΑΠΟ', 'ΕΩΣ'].forEach((t, j) => { ws.getCell(lr + 1, c0 + j).value = t; });
  for (let i = 0; i < 12; i++) ws.getCell(lr + 2 + i, c0).value = i + 1;
  return { name: 'HK4 φόρμα «ετικέτα: αριθμός»', buf: await out(wb), front: 'ΑΝΑΦΟΡΑ', truth, desc: 'no table: single cells next to labels, and a list of absent people by name' };
}

// ---------------------------------------------------------------- HK5: ένας πίνακας σε δύο μισά δίπλα δίπλα, το καθένα με δική του στήλη βαθμών
export async function hk5(seed: number): Promise<HkTpl> {
  const r = rng(seed); const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('ΕΜΠΡΟΣ');
  const r0 = 5 + Math.floor(r() * 3);
  ws.getCell(2, 1).value = 'ΗΜΕΡΗΣΙΑΣ ΑΝΑΦΟΡΑΣ 2ου ΛΟΧΟΥ ΤΗΣ 01/01/26';
  const rows: [string, string[]][] = [['Ταγματάρχες', [R.EPIL]], ['Λοχαγοί', [R.IL]], ['Υπολοχαγοί-Ανθυπολοχαγοί', [R.ANTH]], ['Ανθυπασπιστές', [R.ANST]], ['Αρχιλοχίες', [R.ALX]], ['Επιλοχίες', [R.EPX]], ['Λοχίες', [R.LX]], ['Δεκανείς', [R.DN]], ['Στρατιώτες', [R.STR]]];
  const halves: [number, [string, string][]][] = [
    [1, [['ΤΟΠΟΘΕΤΗΜΕΝΟΙ', 'placed'], ['ΠΡΟΣΚΟΛΛΗΜΕΝΟΙ', 'attached'], ['ΥΠΗΡΕΣΙΑ ΕΝΤΟΣ ΣΤΡΑΤΟΠΕΔΟΥ', 'yp'], ['ΕΛΕΥΘΕΡΟΙ ΥΠΗΡΕΣΙΑΣ', 'ey'], ['ΤΙΜΩΡΗΜΕΝΟΙ', 'tim'], ['ΜΑΓΕΙΡΕΙΑ', 'mag']]],
    [10, [['ΚΑΝΟΝΙΚΕΣ', 'ka'], ['ΑΝΑΡΡΩΤΙΚΕΣ', 'an'], ['ΕΙΔΙΚΕΣ', 'eid'], ['ΝΟΣΟΚΟΜΕΙΟ', 'nos'], ['ΣΕ ΕΚΠΑΙΔΕΥΣΗ', 'ekp'], ['ΣΕ ΑΛΛΗ ΜΟΝΑΔΑ', 'allh']]]
  ];
  const truth: TruthCell[] = [];
  for (const [c0, cols] of halves) {
    ws.getCell(r0, c0).value = c0 === 1 ? 'ΔΥΝΑΜΗ - ΚΩΛΥΟΜΕΝΟΙ' : 'ΑΠΟΝΤΕΣ'; ws.mergeCells(r0, c0, r0, c0 + cols.length);
    ws.getCell(r0 + 1, c0).value = 'ΒΑΘΜΟΙ'; cols.forEach(([t], j) => { ws.getCell(r0 + 1, c0 + 1 + j).value = t; });
    rows.forEach(([label, keys], i) => { const rr = r0 + 2 + i; ws.getCell(rr, c0).value = label; cols.forEach(([, spec], j) => { box(ws, rr, c0 + 1 + j); truth.push({ sheet: 'ΕΜΠΡΟΣ', r: rr, c: c0 + 1 + j, rows: keys, col: spec }); }); });
  }
  return { name: 'HK5 πίνακας σε δύο μισά δίπλα δίπλα', buf: await out(wb), front: 'ΕΜΠΡΟΣ', truth, desc: 'the app\'s own words, but the table is two halves side by side, each with its own rank column' };
}

// ---------------------------------------------------------------- HK6: οι λέξεις και η φορά της εφαρμογής, μόνο μετακινημένο και με δύο δικές στήλες
export async function hk6(seed: number): Promise<HkTpl> {
  const r = rng(seed); const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('μπροστινο');
  const r0 = 8 + Math.floor(r() * 5), c0 = 1 + Math.floor(r() * 3);
  ws.getCell(3, c0).value = 'ΗΜΕΡΗΣΙΑΣ ΑΝΑΦΟΡΑΣ 4ης ΙΛΗΣ ΤΗΣ 01/01/26';
  const rows: [string, string[]][] = [['Επίλαρχοι', [R.EPIL]], ['Ίλαρχοι', [R.IL]], ['Ανθυπίλαρχοι-Ανθλγοι', [R.ANTH]], ['Ανθυπασπιστές', [R.ANST]], ['ΔΕΑ', [R.DEA]], ['Αρχιλοχίες', [R.ALX]], ['Επιλοχίες', [R.EPX]], ['Λοχίες', [R.LX]], ['Δεκανείς', [R.DN]], ['ΕΠΟΠ Στρατιώτης', [R.EPOP]], ['ΟΒΑ Στρατιώτης', [R.OBA]], ['Στρατιώτες', [R.STR]]];
  const cols: [string, string][] = [['ΤΟΠΟΘΕΤΗΜΕΝΟΙ', 'placed'], ['ΠΡΟΣΚΟΛΛΗΜΕΝΟΙ', 'attached'], ['ΣΥΝΟΛΟ', '=d'], ['ΥΠΗΡΕΣΙΑ ΕΝΤΟΣ ΣΤΡΑΤΟΠΕΔΟΥ', 'yp'], ['ΕΛΕΥΘΕΡΟΙ ΥΠΗΡΕΣΙΑΣ', 'ey'], ['ΤΙΜΩΡΗΜΕΝΟΙ', 'tim'], ['ΜΑΓΕΙΡΕΙΑ', 'mag'], ['ΚΑΡΑΝΤΙΝΑ', '?'], ['ΣΥΝΟΛΟ ΚΩΛΥΟΜΕΝΩΝ', '=k'], ['ΚΑΝΟΝΙΚΕΣ', 'ka'], ['ΑΝΑΡΡΩΤΙΚΕΣ', 'an'], ['ΕΙΔΙΚΕΣ', 'eid'], ['ΝΟΣΟΚΟΜΕΙΟ', 'nos'], ['ΑΣΚΗΣΗ', '?'], ['ΣΕ ΕΚΠΑΙΔΕΥΣΗ', 'ekp'], ['ΣΕ ΑΛΛΗ ΜΟΝΑΔΑ', 'allh'], ['ΣΥΝΟΛΟ ΑΠΟΝΤΩΝ', '=a'], ['ΔΙΑΘΕΣΙΜΟΙ', '=v']];
  ws.getCell(r0, c0).value = 'ΒΑΘΜΟΙ'; cols.forEach(([t], j) => { ws.getCell(r0, c0 + 1 + j).value = t; ws.getCell(r0, c0 + 1 + j).alignment = { textRotation: 90, wrapText: true }; });
  const at = (spec: string) => c0 + 1 + cols.findIndex(x => x[1] === spec);
  const truth: TruthCell[] = [];
  rows.forEach(([label, keys], i) => {
    const rr = r0 + 1 + i; ws.getCell(rr, c0).value = label;
    cols.forEach(([, spec], j) => {
      const cc = c0 + 1 + j; box(ws, rr, cc);
      if (spec === '=d') ws.getCell(rr, cc).value = { formula: L(at('placed')) + rr + '+' + L(at('attached')) + rr, result: 0 };
      else if (spec === '=k') ws.getCell(rr, cc).value = { formula: 'SUM(' + L(at('yp')) + rr + ':' + L(cc - 1) + rr + ')', result: 0 };
      else if (spec === '=a') ws.getCell(rr, cc).value = { formula: 'SUM(' + L(at('ka')) + rr + ':' + L(cc - 1) + rr + ')', result: 0 };
      else if (spec === '=v') ws.getCell(rr, cc).value = { formula: L(at('=d')) + rr + '-' + L(at('=a')) + rr, result: 0 };
      else if (spec !== '?') truth.push({ sheet: 'μπροστινο', r: rr, c: cc, rows: keys, col: spec });
      else truth.push({ sheet: 'μπροστινο', r: rr, c: cc, rows: keys, col: 'EMPTY', note: 'own column: must stay empty' });
    });
  });
  const tr = r0 + 1 + rows.length; ws.getCell(tr, c0).value = 'ΓΕΝΙΚΟ ΣΥΝΟΛΟ'; cols.forEach((_, j) => { const cc = c0 + 1 + j; ws.getCell(tr, cc).value = { formula: 'SUM(' + L(cc) + (r0 + 1) + ':' + L(cc) + (tr - 1) + ')', result: 0 }; });
  ws.getCell(tr + 2, c0 + 12).value = 'Αυλώνας, 01 Ιαν 26';
  const bk = wb.addWorksheet('πισω'); bk.getCell('A1').value = '1. ΕΓΓΡΑΦΕΣ:'; bk.getCell('A4').value = '2. ΔΙΑΓΡΑΦΕΣ:'; bk.getCell('A7').value = '6. ΛΟΙΠΑ:';
  return { name: 'HK6 οι λέξεις της εφαρμογής, μετακινημένο, 2 δικές στήλες', buf: await out(wb), front: 'μπροστινο', truth, desc: 'the app\'s own words; table moved; two own columns (ΚΑΡΑΝΤΙΝΑ, ΑΣΚΗΣΗ) the app must leave empty' };
}

export const HK_LAYOUTS = [hk1, hk2, hk3, hk4, hk5, hk6];

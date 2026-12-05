// Συμπλήρωση των «ιερών» templates σε επίπεδο XML (06 §2): αλλάζουμε μόνο τις τιμές των κελιών,
// κρατάμε στυλ, συγχωνεύσεις, διάταξη σελίδας και τύπους όπως τα έφτιαξε ο λοχίας στο Excel.
// Δεν γράφουμε ποτέ πάνω σε κελί με τύπο. Για λίστες που ξεπερνούν τις γραμμές του εντύπου,
// αντιγράφουμε μια γραμμή-πρότυπο και σπρώχνουμε ό,τι είναι από κάτω (υπογραφές κ.λπ.).
import JSZip from 'jszip';
import crypto from 'crypto';
import { sheetRelsPath, resolveTarget, parseDrawings, EMU_PX } from './xlDrawings';
import { lowerOrd, upperOrd } from '../shared/text';
import { digitPx, fitText, minSize, textPx, type Box, type Fit, type FontSpec } from './textfit';
const WIDE_MAX = 60;   // χαρακτήρες: ως εδώ φαρδαίνει μια στήλη πίνακα για να χωρά ό,τι γράφτηκε (fitSheet)
import { tablePart, type XlLook, type XlPart } from '../shared/xlLook';

export const REPORT_MARK = 'GL_ENTYPO';
// Κομμάτια του φύλλου με σταθερό μέγεθος στην εκτύπωση (κεφαλίδα, ημερομηνία, τίτλος, υπογραφές: print.ts)
export const FIXED_MARK = 'GL_STATHERA';
// Πίνακες των Εντύπων χωρίς γραμμή επικεφαλίδων (Michael, 29/10): οι περιοχές όπου ήταν η γραμμή (κρυφή τώρα, ή άδεια), για την ταξινόμηση της εκτύπωσης
export const NOHEAD_MARK = 'GL_XORIS_EPIKEFALIDA';
export const sheetSafe = (name: string) => name.replace(/[\\/?*[\]:]/g, '-').slice(0, 31);
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ZIP_DATE = new Date(2020, 0, 1);   // βλ. save()
// Χαρακτήρες που δεν επιτρέπει το XML (π.χ. από επικόλληση)
const clean = (s: string) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
// Ό,τι γράφει η εφαρμογή στο Excel μπαίνει με κεφαλαία χωρίς τόνους (Michael, 13/10): κείμενα κελιών, κείμενο με μορφή και λίστες επιλογής.
// Οι τύποι και οι αριθμοί μένουν όπως είναι.
const text = (s: string) => clean(upperOrd(s));

export const colNum = (c: string) => c.split('').reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0);
export const colName = (n: number) => { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
export const splitRef = (ref: string) => { const m = /^\$?([A-Z]+)\$?(\d+)$/.exec(ref); if (!m) throw new Error('Λάθος κελί: ' + ref); return { c: colNum(m[1]), r: Number(m[2]) }; };

interface Cell { col: number; attrs: string; inner: string; selfClose: boolean }
interface Row { r: number; attrs: string; cells: Cell[] }

// μία κανονική έκφραση για κάθε όνομα (το attr καλείται για κάθε κελί)
const ATTR_RE = new Map<string, RegExp>();
export const attrRe = (name: string) => { let re = ATTR_RE.get(name); if (!re) { re = new RegExp('\\s' + name + '="([^"]*)"'); ATTR_RE.set(name, re); } return re; };
const attr = (attrs: string, name: string) => { const m = attrRe(name).exec(attrs); return m ? m[1] : null; };
const setAttr = (attrs: string, name: string, v: string | null) => {
  const re = new RegExp('\\s' + name + '="[^"]*"');
  if (v == null) return attrs.replace(re, '');
  return re.test(attrs) ? attrs.replace(re, ` ${name}="${v}"`) : attrs + ` ${name}="${v}"`;
};

// Μετακίνηση αναφοράς γραμμής: κάθε γραμμή > after πηγαίνει +n. Με n < 0 (σβήνονται οι γραμμές μετά την after) η αρχή μιας
// περιοχής που ήταν στη γραμμή που σβήστηκε μένει εκεί (δείχνει πια την επόμενη) και το τέλος ανεβαίνει, όπως στο Excel.
const shiftRange = (a: string, b: string | undefined, after: number, n: number) => {
  const at = (x: string, th: number) => { const m = /^(\$?[A-Z]+\$?)(\d+)$/.exec(x); if (!m) return { s: x, r: 0 }; const r = Number(m[2]) > th ? Number(m[2]) + n : Number(m[2]); return { s: m[1] + r, r, c: m[1] }; };
  if (b == null) return at(a, after).s;
  const x = at(a, n < 0 ? after - n : after), y = at(b, after);
  return x.s + ':' + (y.r < x.r && y.c ? y.c + x.r : y.s);
};
const shiftRef = (ref: string, after: number, n: number) => ref.replace(/(\$?[A-Z]+\$?\d+)(?::(\$?[A-Z]+\$?\d+))?/g, (_m, a: string, b: string | undefined) => shiftRange(a, b, after, n));

// Το ίδιο μέσα σε τύπο: μόνο οι αναφορές στο φύλλο που άλλαξε. Στο ίδιο του το φύλλο (own) μετρούν και όσες δεν
// γράφουν φύλλο· στα άλλα φύλλα μόνο όσες γράφουν το όνομά του. Κείμενα σε εισαγωγικά και ονόματα συναρτήσεων μένουν όπως είναι.
const REF_RE = /(?<![\p{L}\p{N}_.$])((?:'(?:[^']|'')+'|[\p{L}\p{N}_.]+)!)?(\$?[A-Z]{1,3}\$?\d+)(?::(\$?[A-Z]{1,3}\$?\d+))?(?![\p{L}\p{N}_(!])/gu;
const sheetOf = (q: string) => (q.startsWith("'") ? q.slice(1, -2).replace(/''/g, "'") : q.slice(0, -1)).toLowerCase();
export function shiftFormula(f: string, sheet: string, own: boolean, after: number, n: number): string {
  const name = sheet.toLowerCase();
  const plain = unesc(f);
  const out = plain.split(/("(?:[^"]|"")*")/).map((part, i) => i % 2 ? part : part.replace(REF_RE, (m, q: string | undefined, a: string, b: string | undefined) => {
    if (q ? sheetOf(q) !== name : !own) return m;
    return (q || '') + shiftRange(a, b, after, n);
  })).join('');
  return out === plain ? f : out.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
// Νέες γραμμές ακριβώς κάτω από το τέλος μιας λίστας: οι περιοχές που ξεκινούν από την αρχή της (γραμμή from ή from+1)
// και σταματούν στη γραμμή last φτάνουν ως τη γραμμή to, π.χ. COUNTIF(I4:I158, "1") → COUNTIF(I4:I159, "1")
export function growFormula(f: string, sheet: string, own: boolean, from: number, last: number, to: number): string {
  const name = sheet.toLowerCase();
  const plain = unesc(f);
  const out = plain.split(/("(?:[^"]|"")*")/).map((part, i) => i % 2 ? part : part.replace(REF_RE, (m, q: string | undefined, a: string, b: string | undefined) => {
    if (!b || (q ? sheetOf(q) !== name : !own)) return m;
    const ra = splitRef(a).r, rb = splitRef(b).r;
    return ra >= from && ra <= from + 1 && rb === last ? (q || '') + a + ':' + b.replace(/\d+$/, String(to)) : m;
  })).join('');
  return out === plain ? f : out.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
// Περιοχές που ξεκινούν από τη γραμμή from ξεκινούν από τη γραμμή to (όταν μπαίνουν/βγαίνουν γραμμές στην αρχή μιας λίστας: το Excel αφήνει την αρχή στο παλιό πρώτο στοιχείο)
export function pullFormula(f: string, sheet: string, own: boolean, from: number, to: number): string {
  const name = sheet.toLowerCase();
  const plain = unesc(f);
  const out = plain.split(/("(?:[^"]|"")*")/).map((part, i) => i % 2 ? part : part.replace(REF_RE, (m, q: string | undefined, a: string, b: string | undefined) => {
    if (!b || (q ? sheetOf(q) !== name : !own)) return m;
    return splitRef(a).r === from ? (q || '') + a.replace(/\d+$/, String(to)) + ':' + b : m;
  })).join('');
  return out === plain ? f : out.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
// Οι τύποι ενός κελιού (και η περιοχή των κοινών τύπων/πινάκων τύπων, ref="…")
const shiftCellFormulas = (inner: string, sheet: string, own: boolean, after: number, n: number) =>
  inner.replace(/<f(\s[^>]*?)?(?:\/>|>([\s\S]*?)<\/f>)/g, (_m, fa = '', body: string | undefined) => {
    const a = own ? fa.replace(/\sref="([^"]+)"/, (_x: string, r: string) => ` ref="${shiftRef(r, after, n)}"`) : fa;
    return body == null ? `<f${a}/>` : `<f${a}>${shiftFormula(body, sheet, own, after, n)}</f>`;
  });

// Το ίδιο για ΣΤΗΛΕΣ (insertCols): κάθε στήλη > after πηγαίνει +n (ως τη μέγιστη, XFD). Η αρχή και το τέλος μιας περιοχής μετακινούνται ξεχωριστά,
// οπότε μια περιοχή που περιέχει τη θέση της νέας στήλης μεγαλώνει, όπως στο Excel· όσες τελειώνουν ακριβώς πριν από αυτήν μένουν (growColFormulas)
const MAX_COL = 16384;
const shiftColRange = (a: string, b: string | undefined, after: number, n: number) => {
  const at = (x: string) => { const m = /^(\$?)([A-Z]+)(\$?\d+)$/.exec(x); if (!m) return x; const c = colNum(m[2]); return m[1] + colName(c > after ? Math.min(MAX_COL, c + n) : c) + m[3]; };
  return b == null ? at(a) : at(a) + ':' + at(b);
};
const shiftColRef = (ref: string, after: number, n: number) => ref.replace(/(\$?[A-Z]+\$?\d+)(?::(\$?[A-Z]+\$?\d+))?/g, (_m, a: string, b: string | undefined) => shiftColRange(a, b, after, n));
export function shiftColFormula(f: string, sheet: string, own: boolean, after: number, n: number): string {
  const name = sheet.toLowerCase();
  const plain = unesc(f);
  const out = plain.split(/("(?:[^"]|"")*")/).map((part, i) => i % 2 ? part : part.replace(REF_RE, (m, q: string | undefined, a: string, b: string | undefined) => {
    if (q ? sheetOf(q) !== name : !own) return m;
    return (q || '') + shiftColRange(a, b, after, n);
  })).join('');
  return out === plain ? f : out.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
// Περιοχές τύπου που τελειώνουν στη στήλη last (και ξεκινούν πριν από αυτήν) φτάνουν ως τη στήλη to: SUM(F17:M17) → SUM(F17:N17)
export function growColFormula(f: string, sheet: string, own: boolean, last: number, to: number): string {
  const name = sheet.toLowerCase();
  const plain = unesc(f);
  const out = plain.split(/("(?:[^"]|"")*")/).map((part, i) => i % 2 ? part : part.replace(REF_RE, (m, q: string | undefined, a: string, b: string | undefined) => {
    if (!b || (q ? sheetOf(q) !== name : !own)) return m;
    const ca = splitRef(a).c, cb = splitRef(b).c;
    return ca < last && cb === last ? (q || '') + a + ':' + b.replace(/^(\$?)[A-Z]+/, '$1' + colName(to)) : m;
  })).join('');
  return out === plain ? f : out.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
const shiftCellFormulasCols = (inner: string, sheet: string, own: boolean, after: number, n: number) =>
  inner.replace(/<f(\s[^>]*?)?(?:\/>|>([\s\S]*?)<\/f>)/g, (_m, fa = '', body: string | undefined) => {
    const a = own ? fa.replace(/\sref="([^"]+)"/, (_x: string, r: string) => ` ref="${shiftColRef(r, after, n)}"`) : fa;
    return body == null ? `<f${a}/>` : `<f${a}>${shiftColFormula(body, sheet, own, after, n)}</f>`;
  });

// Σειρά των στοιχείων μετά το <sheetData> (το Excel δεν ανοίγει φύλλο με άλλη σειρά)
const TAIL_ORDER = ['sheetCalcPr', 'sheetProtection', 'protectedRanges', 'scenarios', 'autoFilter', 'sortState', 'dataConsolidate', 'customSheetViews', 'mergeCells', 'phoneticPr', 'conditionalFormatting', 'dataValidations',
  'hyperlinks', 'printOptions', 'pageMargins', 'pageSetup', 'headerFooter', 'rowBreaks', 'colBreaks', 'customProperties', 'cellWatches', 'ignoredErrors', 'smartTags', 'drawing', 'legacyDrawing', 'legacyDrawingHF', 'drawingHF', 'picture', 'oleObjects', 'controls', 'webPublishItems', 'tableParts', 'extLst'];
function tailInsert(tail: string, name: string, xml: string): string {
  let at = tail.lastIndexOf('</worksheet>');
  for (const el of TAIL_ORDER.slice(TAIL_ORDER.indexOf(name) + 1)) { const i = tail.search(new RegExp('<' + el + '[\\s/>]')); if (i >= 0 && i < at) at = i; }
  return tail.slice(0, at) + xml + tail.slice(at);
}

export class Sheet {
  private head = ''; private tail = ''; private rows: Row[] = [];
  // Κελιά που έγραψε η εφαρμογή: στην αποθήκευση ελέγχεται αν χωράει το κείμενό τους (Workbook.fitSheet)
  readonly wrote = new Set<string>();
  // Τα κοινά κείμενα του βιβλίου: το get() δίνει το κείμενο, όχι τον αριθμό του (templates από Excel/LibreOffice)
  sst: string[] = [];
  constructor(public name: string, public path: string, xml: string) {
    const a = xml.indexOf('<sheetData'); const b = xml.indexOf('</sheetData>');
    if (a < 0) throw new Error('Το φύλλο ' + name + ' δεν έχει δεδομένα');
    if (b < 0) { // <sheetData/>
      const e = xml.indexOf('/>', a) + 2; this.head = xml.slice(0, a) + '<sheetData>'; this.tail = '</sheetData>' + xml.slice(e); return;
    }
    const open = xml.indexOf('>', a) + 1;
    this.head = xml.slice(0, open); this.tail = xml.slice(b);
    const body = xml.slice(open, b);
    const rowRe = /<row\b([^>]*?)(\/>|>([\s\S]*?)<\/row>)/g; let m: RegExpExecArray | null;
    while ((m = rowRe.exec(body))) {
      const r = Number(attr(m[1], 'r'));
      const cells: Cell[] = [];
      const cellRe = /<c\b([^>]*?)(\/>|>([\s\S]*?)<\/c>)/g; let k: RegExpExecArray | null;
      const inner = m[3] || '';
      while ((k = cellRe.exec(inner))) cells.push({ col: splitRef(attr(k[1], 'r')!).c, attrs: k[1], inner: k[3] || '', selfClose: k[2] === '/>' });
      this.rows.push({ r, attrs: m[1], cells });
    }
  }

  private row(r: number, create = true): Row | undefined {
    let x = this.rows.find(y => y.r === r);
    if (!x && create) { x = { r, attrs: ` r="${r}"`, cells: [] }; this.rows.push(x); this.rows.sort((a, b) => a.r - b.r); }
    return x;
  }
  private cell(ref: string, create = true): Cell | undefined {
    const { c, r } = splitRef(ref); const row = this.row(r, create); if (!row) return;
    let x = row.cells.find(y => y.col === c);
    if (!x && create) {
      // στυλ: από τη στήλη ή τη γραμμή αν υπάρχει, αλλιώς κανένα
      const s = attr(row.attrs, 's'); x = { col: c, attrs: ` r="${ref}"` + (s && attr(row.attrs, 'customFormat') === '1' ? ` s="${s}"` : ''), inner: '', selfClose: true };
      row.cells.push(x); row.cells.sort((a, b) => a.col - b.col);
    }
    return x;
  }
  hasFormula(ref: string) { return !!this.cell(ref, false)?.inner.includes('<f'); }
  style(ref: string): number | null { const x = this.cell(ref, false); const v = x && attr(x.attrs, 's'); return v == null ? null : Number(v); }
  setStyle(ref: string, style: number): this { const x = this.cell(ref)!; x.attrs = setAttr(x.attrs, 's', String(style)); return this; }
  // Αριθμός με συγκεκριμένο στυλ (π.χ. ημερομηνία ως αριθμός του Excel με μορφή ημερομηνίας)
  setNumber(ref: string, n: number, style?: number | null): this {
    this.set(ref, n);
    if (style != null) { const x = this.cell(ref)!; x.attrs = setAttr(x.attrs, 's', String(style)); }
    return this;
  }
  // Κάθε κελί που υπάρχει στο XML (για ανάγνωση τιμών): γραμμή και στήλη από 1
  *cells(): Generator<{ r: number; c: number; t: string | null; s: number | null; inner: string }> {
    for (const row of this.rows) for (const c of row.cells) {
      const s = attr(c.attrs, 's');
      yield { r: row.r, c: c.col, t: attr(c.attrs, 't'), s: s == null ? null : Number(s), inner: c.inner };
    }
  }

  // Γράφει τιμή κρατώντας το στυλ (s="…"). null = άδειασμα.
  set(ref: string, v: string | number | null | undefined, keepCase = false): this {
    const x = this.cell(ref)!;
    if (x.inner.includes('<f')) throw new Error(`Το κελί ${this.name}!${ref} έχει τύπο και δεν αλλάζει`);
    let a = setAttr(x.attrs, 't', null);
    if (v == null || v === '') { x.attrs = a; x.inner = ''; x.selfClose = true; return this; }
    if (typeof v === 'number') { x.attrs = a; x.inner = `<v>${v}</v>`; }
    else { x.attrs = setAttr(a, 't', 'inlineStr'); x.inner = `<is><t xml:space="preserve">${esc(keepCase ? clean(String(v)) : text(v))}</t></is>`; }
    x.selfClose = false; this.wrote.add(ref); return this;
  }
  // Τύπος σε καινούργιο κελί (χωρίς «=»): ο Excel τον υπολογίζει στο άνοιγμα (fullCalcOnLoad στο save)
  setFormula(ref: string, f: string): this {
    const x = this.cell(ref)!; x.attrs = setAttr(x.attrs, 't', null); x.inner = `<f>${esc(f)}</f>`; x.selfClose = false; return this;
  }
  // Άλλος τύπος (χωρίς «=») σε κελί που έχει ήδη τύπο: ο κοινός τύπος γίνεται απλός και η τιμή που είχε υπολογίσει το Excel μένει ώσπου να ανοίξει ξανά το αρχείο
  reFormula(ref: string, f: string): this {
    const x = this.cell(ref, false); if (x && x.inner.includes('<f')) x.inner = x.inner.replace(/<f(\s[^>]*)?(?:\/>|>[\s\S]*?<\/f>)/, () => `<f>${esc(f)}</f>`);
    return this;
  }
  // Κείμενο με μορφή ανά κομμάτι (π.χ. υπογραμμισμένη διάρκεια ποινής): runs έτοιμα <r>…</r>. Κρατά το στυλ του κελιού.
  setRuns(ref: string, runs: string): this {
    const x = this.cell(ref)!;
    if (x.inner.includes('<f')) throw new Error(`Το κελί ${this.name}!${ref} έχει τύπο και δεν αλλάζει`);
    x.attrs = setAttr(x.attrs, 't', 'inlineStr'); x.inner = `<is>${runs}</is>`; x.selfClose = false; this.wrote.add(ref); return this;
  }
  // Μέγεθος γραμμάτων σε όλα τα κομμάτια ενός κειμένου με μορφή (setRuns)
  sizeRuns(ref: string, sz: number): this {
    const x = this.cell(ref, false); if (x) x.inner = x.inner.replace(/<sz val="[^"]*"\/>/g, `<sz val="${sz}"/>`);
    return this;
  }
  // Όλα τα κελιά με τιμή, για έλεγχο χωρητικότητας σε αρχείο που δεν έγραψε το Sheet.set (ExcelJS)
  markAll(): this { for (const row of this.rows) for (const c of row.cells) if (c.inner) this.wrote.add(colName(c.col) + row.r); return this; }
  // Τιμή όπως είναι στο XML: τύπος (t), στυλ και περιεχόμενο· null για κενό
  // Το στυλ ενός κελιού, ακόμα και άδειου (null: χωρίς στυλ· undefined: το κελί δεν υπάρχει στο αρχείο)
  styleOf(ref: string): number | null | undefined { const x = this.cell(ref, false); if (!x) return undefined; const s = attr(x.attrs, 's'); return s == null ? null : Number(s); }
  raw(ref: string): { t: string | null; s: number | null; inner: string } | null {
    const x = this.cell(ref, false); if (!x || !x.inner || /^<v\/>$|^<is\/>$/.test(x.inner)) return null;
    const s = attr(x.attrs, 's'); return { t: attr(x.attrs, 't'), s: s == null ? null : Number(s), inner: x.inner };
  }
  // Γράφει ό,τι έδωσε το raw (μετακίνηση κελιού, layout.ts)· null = άδειασμα. Τα κελιά με τύπο δεν αλλάζουν.
  setRaw(ref: string, x: { t: string | null; inner: string } | null): this {
    const c = this.cell(ref)!; if (c.inner.includes('<f')) return this;
    c.attrs = setAttr(c.attrs, 't', x ? x.t : null); c.inner = x ? x.inner : ''; c.selfClose = !c.inner;
    if (c.inner) this.wrote.add(ref); else this.wrote.delete(ref);
    return this;
  }
  // Σβήνει όλα τα κελιά μιας γραμμής (και τα στυλ τους): κενή γραμμή χωρίς πλαίσια
  dropCells(r: number): this { const x = this.row(r, false); if (x) x.cells = []; return this; }
  // Η τελευταία γραμμή με κελί
  lastRow(): number { return this.rows.reduce((a, r) => (r.cells.length && r.r > a ? r.r : a), 0); }
  // Τελευταία στήλη με κελί σε κάποια γραμμή (ή συγχώνευση)
  lastCol(): number { let n = 0; for (const row of this.rows) for (const c of row.cells) if (c.col > n) n = c.col; for (const m of this.merges()) if (m.c2 > n) n = m.c2; return n; }
  rowHidden(r: number): boolean { return /^(1|true)$/.test(attr(this.row(r, false)?.attrs || '', 'hidden') || ''); }
  // Συγχώνευση που ξεκινά από το κελί (π.χ. G11:K11)
  mergeAt(ref: string): { c1: number; r1: number; c2: number; r2: number } | null {
    const { c, r } = splitRef(ref);
    for (const m of this.tail.matchAll(/<mergeCell ref="([^"]+)"\/>/g)) {
      const [a, b] = m[1].split(':'); const A = splitRef(a), B = splitRef(b || a);
      if (A.c === c && A.r === r) return { c1: A.c, r1: A.r, c2: B.c, r2: B.r };
    }
    return null;
  }
  // Όλες οι συγχωνεύσεις του φύλλου
  merges(): { c1: number; r1: number; c2: number; r2: number }[] {
    return [...this.tail.matchAll(/<mergeCell ref="([^"]+)"\/>/g)].map(m => { const [a, b] = m[1].split(':'); const A = splitRef(a), B = splitRef(b || a); return { c1: A.c, r1: A.r, c2: B.c, r2: B.r }; });
  }
  // Έλεγχοι δεδομένων όπως είναι γραμμένοι (λίστες επιλογής): περιοχές κελιών, τύπος και formula1 (σκέτη τιμή, "Α,Β" ή αναφορά)
  validations(): { sqref: string; type: string; f1: string }[] {
    return [...this.tail.matchAll(/<dataValidation\b([^>]*?)(?:\/>|>([\s\S]*?)<\/dataValidation>)/g)]
      .map(m => ({ sqref: attr(m[1], 'sqref') || '', type: attr(m[1], 'type') || '', f1: unesc(/<formula1>([\s\S]*?)<\/formula1>/.exec(m[2] || '')?.[1] || '') }))
      // Excel 2010+ γράφει τις λίστες που δείχνουν σε άλλο φύλλο στο extLst (x14:dataValidation, με xm:f και xm:sqref)
      .concat([...this.tail.matchAll(/<x14:dataValidation\b([^>]*?)(?:\/>|>([\s\S]*?)<\/x14:dataValidation>)/g)]
        .map(m => ({ sqref: unesc(/<xm:sqref>([\s\S]*?)<\/xm:sqref>/.exec(m[2] || '')?.[1] || ''), type: attr(m[1], 'type') || '', f1: unesc(/<x14:formula1>\s*<xm:f>([\s\S]*?)<\/xm:f>/.exec(m[2] || '')?.[1] || '') })));
  }
  // Νέα συγχώνευση (π.χ. τίτλος A1:K1)
  addMerge(ref: string): this {
    if (/<mergeCells\b[^>]*>/.test(this.tail)) {
      this.tail = this.tail.replace(/<mergeCells\b([^>]*)>/, (_m, a: string) => `<mergeCells${setAttr(a, 'count', String(this.merges().length + 1))}>`).replace('</mergeCells>', `<mergeCell ref="${ref}"/></mergeCells>`);
    } else this.tail = tailInsert(this.tail, 'mergeCells', `<mergeCells count="1"><mergeCell ref="${ref}"/></mergeCells>`);
    return this;
  }
  // Βγάζει μια συγχώνευση (π.χ. όταν οι υπογραφές μπαίνουν σε άλλες θέσεις)
  removeMerge(m: { c1: number; r1: number; c2: number; r2: number }): this {
    const a = colName(m.c1) + m.r1, b = colName(m.c2) + m.r2;
    const before = this.tail;
    this.tail = this.tail.replace(new RegExp('<mergeCell ref="' + a + '(?::' + b + ')?"/>'), '');
    if (this.tail === before) return this;
    const n = this.merges().length;
    this.tail = n ? this.tail.replace(/<mergeCells\b([^>]*)>/, (_m, x: string) => `<mergeCells${setAttr(x, 'count', String(n))}>`) : this.tail.replace(/<mergeCells\b[^>]*>\s*<\/mergeCells>/, '');
    return this;
  }
  // Η μορφή της γραμμής from (ύψος, στυλ κάθε κελιού) στη γραμμή to, χωρίς τιμές και τύπους. Για νέες γραμμές που μιμούνται υπάρχουσα.
  copyLook(from: number, to: number): this {
    const src = this.row(from, false); if (!src) return this;
    const dst = this.row(to)!;
    dst.attrs = setAttr(src.attrs, 'r', String(to));
    dst.cells = src.cells.map(c => ({ col: c.col, attrs: setAttr(setAttr(c.attrs, 'r', colName(c.col) + to), 't', null), inner: '', selfClose: true }));
    return this;
  }
  // Η σειρά της γραμμής r έχει τύπο σε κάποιο κελί
  rowHasFormula(r: number): boolean { return !!this.row(r, false)?.cells.some(c => c.inner.includes('<f')); }
  // Αδειάζει ένα ορθογώνιο (στήλες c1–c2, γραμμές r1–r2): τιμές, μορφή και όσες συγχωνεύσεις είναι ολόκληρες μέσα του. Για τις γραμμές που
  // πρόσθεσε ο ψηλότερος από δύο πίνακες δίπλα-δίπλα: ο κοντύτερος δεν συνεχίζει με άδεια κελιά με πλαίσιο.
  clearBox(c1: number, c2: number, r1: number, r2: number): this {
    for (const row of this.rows) if (row.r >= r1 && row.r <= r2) row.cells = row.cells.filter(c => c.col < c1 || c.col > c2);
    for (const m of this.merges()) if (m.c1 >= c1 && m.c2 <= c2 && m.r1 >= r1 && m.r2 <= r2) this.removeMerge(m);
    return this;
  }
  // Υπάρχει ήδη έλεγχος δεδομένων (λίστα κ.λπ.) σε κάποιο κελί της στήλης c μεταξύ των γραμμών r1–r2;
  hasValidation(c: number, r1: number, r2: number): boolean {
    const refs = [...this.tail.matchAll(/<(?:x14:)?dataValidation\b[^>]*?\ssqref="([^"]+)"/g), ...this.tail.matchAll(/<xm:sqref>([^<]+)<\/xm:sqref>/g)].flatMap(m => m[1].split(/\s+/));
    return refs.some(ref => { const [a, b] = ref.split(':'); try { const A = splitRef(a), B = splitRef(b || a); return A.c <= c && c <= B.c && A.r <= r2 && r1 <= B.r; } catch { return false; } });
  }
  // Λίστα που έβαλε η εφαρμογή σε αυτή τη στήλη (σκέτες τιμές, χωρίς μήνυμα λάθους): οι τιμές της, για να συμπληρωθεί
  // με ό,τι πρόσθεσες στις Λίστες. Δική σου λίστα (με περιοχή κελιών ή με μήνυμα λάθους) δεν επιστρέφεται.
  ownList(c: number, r1: number, r2: number): { sqref: string; items: string[] } | null {
    for (const m of this.tail.matchAll(/<dataValidation\b([^>]*)>\s*<formula1>([^<]*)<\/formula1>\s*<\/dataValidation>/g)) {
      const a = m[1]; const sq = /\ssqref="([^"]+)"/.exec(a)?.[1];
      if (!sq || !/\stype="list"/.test(a) || !/\sshowErrorMessage="0"/.test(a) || /\s/.test(sq)) continue;
      const [x, y] = sq.split(':'); let A, B; try { A = splitRef(x); B = splitRef(y || x); } catch { continue; }
      if (A.c !== c || B.c !== c || A.r > r2 || r1 > B.r) continue;
      const f = unesc(m[2]); if (!/^"[^"]*"$/.test(f)) return null;
      return { sqref: sq, items: f.slice(1, -1).split(',') };
    }
    return null;
  }
  // Νέες τιμές στη λίστα που έβαλε η εφαρμογή (ownList)
  setListItems(sqref: string, items: string[]): this {
    const re = new RegExp('(<dataValidation\\b[^>]*\\ssqref="' + sqref.replace(/[$]/g, '\\$&') + '"[^>]*>\\s*<formula1>)[^<]*(</formula1>)');
    this.tail = this.tail.replace(re, (_m, p1: string, p2: string) => p1 + esc('"' + items.map(upperOrd).join(',') + '"') + p2);
    return this;
  }
  // Λίστα επιλογής (dropdown) που δέχεται και ό,τι άλλο γράψει ο χρήστης (χωρίς μήνυμα λάθους)
  addListValidation(sqref: string, items: string[]): this {
    const dv = `<dataValidation type="list" allowBlank="1" showInputMessage="1" showErrorMessage="0" sqref="${sqref}"><formula1>${esc('"' + items.map(upperOrd).join(',') + '"')}</formula1></dataValidation>`;
    if (/<dataValidations\b[^>]*>/.test(this.tail)) {
      const n = (this.tail.match(/<dataValidation\b/g) || []).length + 1;
      this.tail = this.tail.replace(/<dataValidations\b([^>]*)>/, (_m, a: string) => `<dataValidations${setAttr(a, 'count', String(n))}>`).replace('</dataValidations>', dv + '</dataValidations>');
    } else this.tail = tailInsert(this.tail, 'dataValidations', `<dataValidations count="1">${dv}</dataValidations>`);
    return this;
  }
  // Εκτύπωση για καινούργιο φύλλο: Α4, σε πλάτος μιας σελίδας (όσες σελίδες χρειαστεί σε ύψος), οριζόντια αν είναι φαρδύ.
  // Φύλλο που έχει ήδη δικές του ρυθμίσεις εκτύπωσης δεν αλλάζει.
  setPrintFit(landscape: boolean): this {
    if (/<pageSetup\b/.test(this.tail) || /<sheetPr\b/.test(this.head)) return this;
    this.head = this.head.replace(/<worksheet\b[^>]*>/, m => m + '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>');
    this.tail = tailInsert(this.tail, 'pageMargins', '<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>');
    this.tail = tailInsert(this.tail, 'pageSetup', `<pageSetup paperSize="9" orientation="${landscape ? 'landscape' : 'portrait'}" fitToWidth="1" fitToHeight="0"/>`);
    return this;
  }
  // Το φύλλο που έχει ήδη δικές του ρυθμίσεις εκτύπωσης (template με «Προσαρμογή σε μία σελίδα»): σε πλάτος μιας σελίδας και όσες σελίδες χρειαστεί σε ύψος
  fitTall(): this {
    this.tail = this.tail.replace(/<pageSetup\b[^>]*?(?=\/?>)/, a => setAttr(setAttr(a, 'fitToHeight', '0'), 'scale', null));
    return this;
  }
  // Υποσέλιδο σε κάθε σελίδα (π.χ. «Σελίδα &P από &N» στο κέντρο), μόνο αν το φύλλο δεν έχει ήδη δικό του
  setFooter(center: string): this {
    if (/<headerFooter\b/.test(this.tail)) return this;
    this.tail = tailInsert(this.tail, 'headerFooter', `<headerFooter><oddFooter>&amp;C${esc(center)}</oddFooter></headerFooter>`);
    return this;
  }
  // Σταθερές γραμμές/στήλες (πάγωμα παραθύρου) για καινούργιο φύλλο
  setFreeze(cols: number, rows: number): this {
    if (/<sheetViews\b/.test(this.head)) return this;
    const pane = `<sheetViews><sheetView workbookViewId="0"><pane xSplit="${cols}" ySplit="${rows}" topLeftCell="${colName(cols + 1)}${rows + 1}" activePane="bottomRight" state="frozen"/></sheetView></sheetViews>`;
    this.head = this.head.replace(/(<sheetFormatPr\b|<cols>|<sheetData\b)/, m => pane + m);
    return this;
  }
  // Μπήκαν n γραμμές πάνω από τη γραμμή after+1: η παγωμένη περιοχή (αν έχει γραμμές πάνω από εκεί) κατεβαίνει μαζί τους
  shiftPane(after: number, n: number): this {
    this.head = this.head.replace(/<pane\b[^>]*>/, p => {
      const y = Number(attr(p, 'ySplit') || 0); if (!y || after >= y) return p;
      return setAttr(p, 'ySplit', String(y + n)).replace(/topLeftCell="([A-Z]+)(\d+)"/, (_m, c: string, r: string) => `topLeftCell="${c}${Number(r) + n}"`);
    });
    return this;
  }
  // Σχέδιο (εικόνες) του φύλλου: το id της σχέσης του, ή null. Το ξαναγράφει ο Workbook.save όταν προστεθούν εικόνες (addPicture)
  drawingRid(): string | null { return /<drawing\s[^>]*r:id="([^"]+)"/.exec(this.tail)?.[1] ?? null; }
  addDrawing(rid: string): this {
    if (!/<worksheet\b[^>]*\sxmlns:r=/.test(this.head)) this.head = this.head.replace(/<worksheet\b/, '<worksheet xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"');
    this.tail = tailInsert(this.tail, 'drawing', `<drawing r:id="${rid}"/>`);
    return this;
  }
  // Πλάτη στηλών για καινούργιο φύλλο (μόνο αν το φύλλο δεν έχει ήδη δικά του)
  setColWidths(widths: Record<number, number>): this {
    if (/<cols\b/.test(this.head)) return this;
    const cols = Object.entries(widths).sort((a, b) => +a[0] - +b[0]).map(([c, w]) => `<col min="${c}" max="${c}" width="${w}" customWidth="1"/>`).join('');
    if (cols) this.head = this.head.replace(/<sheetData\b[^>]*>$/, m => `<cols>${cols}</cols>` + m);
    return this;
  }
  // Πλάτος μίας στήλης (σε χαρακτήρες): αλλάζει μόνο αυτή, ακόμα κι αν το <col> της πιάνει κι άλλες στήλες (χωρίζεται)
  setColWidth(c: number, w: number): this {
    const cw = (a: string) => setAttr(setAttr(a, 'width', String(w)), 'customWidth', '1');
    const all = /<cols>([\s\S]*?)<\/cols>/.exec(this.head);
    if (!all) { this.head = this.head.replace(/<sheetData\b[^>]*>$/, m => `<cols><col min="${c}" max="${c}" width="${w}" customWidth="1"/></cols>` + m); return this; }
    const list = [...all[1].matchAll(/<col\b[^>]*?\/?>(?:<\/col>)?/g)].map(m => m[0].replace(/\/?>(<\/col>)?$/, ''));
    const out: string[] = []; let done = false;
    for (const a of list) {
      const min = Number(attr(a, 'min')), max = Number(attr(a, 'max'));
      if (c < min || c > max) { out.push(a); continue; }
      if (min < c) out.push(setAttr(a, 'max', String(c - 1)));
      out.push(cw(setAttr(setAttr(a, 'min', String(c)), 'max', String(c))));
      if (c < max) out.push(setAttr(a, 'min', String(c + 1)));
      done = true;
    }
    if (!done) out.push(`<col min="${c}" max="${c}" width="${w}" customWidth="1"`);
    out.sort((x, y) => Number(attr(x, 'min')) - Number(attr(y, 'min')));
    this.head = this.head.replace(all[0], '<cols>' + out.map(a => a + '/>').join('') + '</cols>');
    return this;
  }
  // Πλάτος στήλης σε χαρακτήρες του Excel (<cols>, αλλιώς το προεπιλεγμένο του φύλλου)
  // τα πλάτη διαβάζονται μία φορά για κάθε μορφή του <cols> (το fitSheet ρωτά για κάθε κελί)
  private cwHead: string | null = null; private cw = new Map<number, number>();
  colWidth(c: number): number {
    if (this.cwHead !== this.head) { this.cwHead = this.head; this.cw.clear(); }
    const hit = this.cw.get(c); if (hit != null) return hit;
    let out: number | null = null;
    for (const m of this.head.matchAll(/<col\b[^>]*>/g)) {
      const min = Number(attr(m[0], 'min')), max = Number(attr(m[0], 'max')), w = attr(m[0], 'width');
      if (c >= min && c <= max && w != null) { out = attr(m[0], 'hidden') === '1' ? 0 : Number(w); break; }
    }
    if (out == null) { const f = /<sheetFormatPr\b[^>]*>/.exec(this.head)?.[0] || ''; out = Number(attr(f, 'defaultColWidth') || 8.43); }
    this.cw.set(c, out); return out;
  }
  rowHeight(r: number): number {
    const ht = attr(this.row(r, false)?.attrs || '', 'ht');
    return Number(ht ?? attr(/<sheetFormatPr\b[^>]*>/.exec(this.head)?.[0] || '', 'defaultRowHeight') ?? 15);
  }
  setRowHidden(r: number): this { const x = this.row(r)!; x.attrs = setAttr(x.attrs, 'hidden', '1'); return this; }
  setRowHeight(r: number, ht: number): this { const x = this.row(r)!; x.attrs = setAttr(setAttr(x.attrs, 'ht', String(ht)), 'customHeight', '1'); return this; }

  // Αναγνώσιμη τιμή (για τεστ): inline string ή αριθμός
  get(ref: string): string | null {
    const x = this.cell(ref, false); if (!x || !x.inner) return null;
    if (x.inner.startsWith('<is>')) return texts(x.inner);
    if (attr(x.attrs, 't') === 's') { const v = /<v>([^<]*)<\/v>/.exec(x.inner)?.[1]; return v == null ? null : this.sst[Number(v)] ?? null; }
    const t = /<t[^>]*>([\s\S]*?)<\/t>/.exec(x.inner) || /<v>([\s\S]*?)<\/v>/.exec(x.inner);
    return t ? t[1].replace(/&#(\d+);/g, (_m, n) => String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_m, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&') : null;
  }
  // Όλα τα μη κενά κελιά (τύποι με «=») και τα merges: για τα golden-file τεστ
  dump(): { cells: Record<string, string>; merges: string[]; print: string } {
    const cells: Record<string, string> = {};
    for (const row of this.rows) for (const c of row.cells) {
      const ref = colName(c.col) + row.r; const f = this.formula(ref); const v = f != null ? '=' + f : this.get(ref);
      if (v != null && v !== '') cells[ref] = v;
    }
    const merges = [...this.tail.matchAll(/<mergeCell ref="([^"]+)"\/>/g)].map(m => m[1]);
    const print = (/<pageSetup\b[^>]*>/.exec(this.tail) || [''])[0].replace(/ r:id="[^"]*"/, '');
    return { cells, merges, print };
  }
  formula(ref: string): string | null { const x = this.cell(ref, false); const f = x && /<f[^>]*>([\s\S]*?)<\/f>/.exec(x.inner); return f ? f[1] : null; }

  // Βάζει n αντίγραφα της γραμμής tpl αμέσως μετά τη γραμμή after (ό,τι είναι κάτω κατεβαίνει n γραμμές).
  insertRows(after: number, n: number, tpl: number, wb: Workbook): void {
    if (n <= 0) return;
    const src = this.row(tpl, false);
    for (const row of this.rows) {
      const moved = row.r > after;
      if (moved) { row.r += n; row.attrs = setAttr(row.attrs, 'r', String(row.r)); }
      for (const c of row.cells) {
        if (moved) c.attrs = setAttr(c.attrs, 'r', colName(c.col) + row.r);
        if (c.inner.includes('<f')) c.inner = shiftCellFormulas(c.inner, this.name, true, after, n);
      }
    }
    const fresh: Row[] = [];
    for (let i = 1; i <= n; i++) {
      const r = after + i;
      const cells = (src?.cells || []).map(c => ({ col: c.col, attrs: setAttr(setAttr(c.attrs, 'r', colName(c.col) + r), 't', null), inner: '', selfClose: true }));
      // ο τύπος =ROW()-6 της αρίθμησης αντιγράφεται όπως είναι (δεν έχει αναφορές)
      src?.cells.forEach((c, j) => { if (/<f>ROW\(\)[^<]*<\/f>/.test(c.inner)) { cells[j].inner = c.inner.replace(/<v>[^<]*<\/v>/, ''); cells[j].selfClose = false; } });
      fresh.push({ r, attrs: setAttr(src ? src.attrs : '', 'r', String(r)), cells });
    }
    this.rows.push(...fresh); this.rows.sort((a, b) => a.r - b.r);
    // συγχωνεύσεις: όσες είναι κάτω κατεβαίνουν, όσες είναι μέσα στη γραμμή-πρότυπο αντιγράφονται
    const tplMerges: string[] = [];
    this.head = this.shiftXmlRefs(this.head, after, n);
    this.tail = this.tail.replace(/<mergeCell ref="([^"]+)"\/>/g, (_m, ref: string) => {
      const [a, b] = ref.split(':'); const ra = splitRef(a).r, rb = splitRef(b || a).r;
      if (ra === tpl && rb === tpl) tplMerges.push(ref);
      return `<mergeCell ref="${shiftRef(ref, after, n)}"/>`;
    });
    if (tplMerges.length) {
      const extra = []; for (let i = 1; i <= n; i++) for (const ref of tplMerges) extra.push(`<mergeCell ref="${ref.replace(/\d+/g, String(after + i))}"/>`);
      this.tail = this.tail.replace(/<mergeCells count="(\d+)">/, (_m, c) => `<mergeCells count="${Number(c) + extra.length}">`).replace('</mergeCells>', extra.join('') + '</mergeCells>');
    }
    this.tail = this.shiftXmlRefs(this.tail, after, n);
    wb.shiftNames(this.name, after, n);
    wb.shiftForeign(this, after, n);
    wb.shiftTables(this, after, n);
  }
  // Α/Α με τύπο «προηγούμενη + 1» (=A4+1, απλός ή κοινός τύπος από σύρσιμο) στη στήλη col (από 1): οι νέες γραμμές
  // after+1…after+n (από 1, μετά το insertRows) μπαίνουν στην αλυσίδα και η πρώτη από κάτω δείχνει πια την τελευταία νέα.
  // Αλλιώς η νέα γραμμή θα έπαιρνε αριθμό και η από κάτω θα συνέχιζε από την από πάνω (1, 2, 9, 3, 4).
  chainAa(col: number, after: number, n: number): boolean {
    const L = colName(col);
    const fOf = (r: number) => { const c = this.cell(L + r, false); return c && c.inner.includes('<f') ? /<f(\s[^>]*)?(?:\/>|>([\s\S]*?)<\/f>)/.exec(c.inner) : null; };
    const prevPlus = (text: string | undefined, r: number) => !!text && new RegExp('^\\$?' + L + '\\$?' + (r - 1) + '\\s*\\+\\s*1$').test(unesc(text).trim());
    // κοινός τύπος: ο τύπος του πρώτου κελιού (master) ισχύει σχετικά και για τα άλλα
    const sharedOk = (attrs: string) => {
      const si = attr(attrs, 'si'); if (si == null || attr(attrs, 't') !== 'shared') return false;
      for (const row of this.rows) for (const c of row.cells) { if (c.col !== col) continue; const m = /<f(\s[^>]*)>([\s\S]*?)<\/f>/.exec(c.inner); if (m && attr(m[1], 't') === 'shared' && attr(m[1], 'si') === si) return prevPlus(m[2], row.r); }
      return false;
    };
    const chain = (f: RegExpExecArray | null, r: number) => !!f && (f[2] != null && f[2] !== '' ? prevPlus(f[2], r) : sharedOk(f[1] || ''));
    const below = fOf(after + n + 1), above = fOf(after);
    const belowOld = !!below && below[2] != null && below[2] !== '' && prevPlus(below[2], after + 1);   // ακόμα δείχνει τη γραμμή after
    if (!belowOld && !chain(below, after + n + 1) && !chain(above, after)) return false;
    for (let r = after + 1; r <= after + n; r++) this.setFormula(L + r, L + (r - 1) + '+1');
    if (belowOld) { const c = this.cell(L + (after + n + 1))!; c.inner = c.inner.replace(/(<f(?:\s[^>]*)?>)[\s\S]*?(<\/f>)/, '$1' + L + (after + n) + '+1$2').replace(/<v>[^<]*<\/v>/, ''); }
    return true;
  }
  // Σβήνει τη γραμμή at (από 1) και ανεβάζει μία ό,τι είναι από κάτω. Οι αναφορές στη γραμμή που σβήστηκε δείχνουν πια τη
  // γραμμή από πάνω, οπότε το τέλος μιας περιοχής μικραίνει (COUNTIF(I4:I159) → I4:I158). Για να φύγει ξανά μια γραμμή
  // που είχε βάλει η εφαρμογή (αναίρεση)· όχι σε φύλλο με πίνακα του Excel (false: δεν σβήστηκε).
  // pics: true = επιτρέπονται εικόνες στο φύλλο (π.χ. το λογότυπο της μονάδας): όσες είναι κάτω από τη γραμμή ανεβαίνουν μαζί της (μόνο η αλλαγή δομής εντύπου άλλης μονάδας το ζητά)
  deleteRow(at: number, wb: Workbook, pics = false): boolean {
    if (/<tableParts\b|<legacyDrawing\b/.test(this.tail) || (!pics && /<drawing\b/.test(this.tail))) return false;   // πίνακες, σχέδια, σχόλια: μόνο άδειασμα
    if (pics && /<drawing\b/.test(this.tail)) wb.shiftTables(this, at, -1);
    const after = at - 1, n = -1;
    this.rows = this.rows.filter(r => r.r !== at);
    for (const row of this.rows) {
      const moved = row.r > at;
      if (moved) { row.r += n; row.attrs = setAttr(row.attrs, 'r', String(row.r)); }
      for (const c of row.cells) {
        if (moved) c.attrs = setAttr(c.attrs, 'r', colName(c.col) + row.r);
        if (c.inner.includes('<f')) c.inner = shiftCellFormulas(c.inner, this.name, true, after, n);
      }
    }
    let gone = 0;
    this.tail = this.tail.replace(/<mergeCell ref="([^"]+)"\/>/g, (_m, ref: string) => {
      const [a, b] = ref.split(':'); if (splitRef(a).r === at && splitRef(b || a).r === at) { gone++; return ''; }
      return `<mergeCell ref="${shiftRef(ref, after, n)}"/>`;
    });
    if (gone) this.tail = this.tail.replace(/<mergeCells count="(\d+)">/, (_m, c) => `<mergeCells count="${Number(c) - gone}">`).replace(/<mergeCells count="0"><\/mergeCells>/, '');
    this.head = this.shiftXmlRefs(this.head, after, n);
    this.tail = this.shiftXmlRefs(this.tail, after, n);
    wb.shiftNames(this.name, after, n);
    wb.shiftForeign(this, after, n);
    return true;
  }
  // Περιοχές τύπων προς το φύλλο sheet που ξεκινούν από τη γραμμή from και ξεκινούν από τη γραμμή to (pullFormula)
  pullStarts(sheet: string, from: number, to: number): number {
    let n = 0;
    for (const row of this.rows) for (const c of row.cells) {
      if (!c.inner.includes('<f')) continue;
      const inner = c.inner.replace(/(<f(?:\s[^>]*)?>)([\s\S]*?)(<\/f>)/g, (_m, o: string, body: string, e: string) => o + pullFormula(body, sheet, sheet === this.name, from, to) + e);
      if (inner !== c.inner) { c.inner = inner; n++; }
    }
    return n;
  }
  // Περιοχές τύπων προς το φύλλο sheet που μεγαλώνουν (growFormula)
  growFormulas(sheet: string, from: number, last: number, to: number): number {
    let n = 0;
    for (const row of this.rows) for (const c of row.cells) {
      if (!c.inner.includes('<f')) continue;
      const inner = c.inner.replace(/(<f(?:\s[^>]*)?>)([\s\S]*?)(<\/f>)/g, (_m, o: string, body: string, e: string) => o + growFormula(body, sheet, sheet === this.name, from, last, to) + e);
      if (inner !== c.inner) { c.inner = inner; n++; }   // η τιμή ξαναϋπολογίζεται στο άνοιγμα (fullCalcOnLoad)
    }
    return n;
  }
  // Βάζει n αντίγραφα της στήλης tpl αμέσως μετά τη στήλη after (από 1)· ό,τι είναι δεξιά πηγαίνει n στήλες δεξιά. Όπως το insertRows, για στήλες:
  // κελιά (μορφή χωρίς τιμές), συγχωνεύσεις (όσες πατούν στη νέα θέση μεγαλώνουν, όσες είναι δεξιά μετακινούνται, όσες είναι μέσα στη στήλη-πρότυπο
  // αντιγράφονται), τύποι (και σε άλλα φύλλα), πλάτη στηλών, περιοχή εκτύπωσης, ονόματα, μορφοποιήσεις υπό όρους, έλεγχοι δεδομένων.
  // Οι τύποι δεν μεγαλώνουν μόνοι τους όταν η νέα στήλη μπαίνει ακριβώς μετά το τέλος μιας περιοχής (SUM(F17:M17)): growCols. false = δεν έγινε (πίνακας Excel).
  insertCols(after: number, n: number, tpl: number, wb: Workbook): boolean {
    if (n <= 0) return true;
    if (/<tableParts\b/.test(this.tail)) return false;
    const width = this.hasColWidth(tpl) ? this.colWidth(tpl) : null;
    for (const row of this.rows) {
      for (const c of row.cells) {
        if (c.col > after) { c.col += n; c.attrs = setAttr(c.attrs, 'r', colName(c.col) + row.r); }
        if (c.inner.includes('<f')) c.inner = shiftCellFormulasCols(c.inner, this.name, true, after, n);
      }
      const src = row.cells.find(c => c.col === tpl);
      if (src) {
        const fresh = Array.from({ length: n }, (_, i) => ({ col: after + 1 + i, attrs: setAttr(setAttr(src.attrs, 'r', colName(after + 1 + i) + row.r), 't', null), inner: '', selfClose: true }));
        row.cells.push(...fresh); row.cells.sort((a, b) => a.col - b.col);
      }
    }
    // πλάτη: τα <col> δεξιά μετακινούνται, όσο πατά στη νέα θέση μεγαλώνει· η νέα στήλη παίρνει το πλάτος της στήλης-πρότυπου
    this.head = this.head.replace(/<col\b[^>]*?\/>/g, x => {
      const min = Number(attr(x, 'min')), max = Number(attr(x, 'max'));
      if (min > after) return setAttr(setAttr(x, 'min', String(Math.min(MAX_COL, min + n))), 'max', String(Math.min(MAX_COL, max + n)));
      if (max > after) return setAttr(x, 'max', String(Math.min(MAX_COL, max + n)));
      return x;
    });
    this.cwHead = null;
    if (width) for (let i = 1; i <= n; i++) this.setColWidth(after + i, width);
    const tplMerges: string[] = [];
    this.tail = this.tail.replace(/<mergeCell ref="([^"]+)"\/>/g, (_m, ref: string) => {
      const [a, b] = ref.split(':'); const A = splitRef(a), B = splitRef(b || a);
      if (A.c === tpl && B.c === tpl) tplMerges.push(ref);
      return `<mergeCell ref="${shiftColRef(ref, after, n)}"/>`;
    });
    if (tplMerges.length) {
      const extra: string[] = []; for (let i = 1; i <= n; i++) for (const ref of tplMerges) extra.push(`<mergeCell ref="${ref.replace(/[A-Z]+(?=\$?\d)/g, colName(after + i))}"/>`);
      this.tail = this.tail.replace(/<mergeCells count="(\d+)">/, (_m, c) => `<mergeCells count="${Number(c) + extra.length}">`).replace('</mergeCells>', extra.join('') + '</mergeCells>');
    }
    this.head = this.shiftColXml(this.head, after, n);
    this.tail = this.shiftColXml(this.tail, after, n);
    wb.shiftNamesCols(this.name, after, n);
    wb.shiftForeignCols(this, after, n);
    return true;
  }
  private hasColWidth(c: number): boolean { return [...this.head.matchAll(/<col\b[^>]*>/g)].some(m => Number(attr(m[0], 'min')) <= c && c <= Number(attr(m[0], 'max')) && attr(m[0], 'width') != null); }
  // Οι περιοχές τύπων της στήλης col που τελειώνουν στη στήλη last φτάνουν ως τη στήλη to (το άθροισμα της ομάδας πήρε και τη νέα στήλη). Πόσα κελιά άλλαξαν.
  growCols(col: number, last: number, to: number): number {
    let n = 0;
    for (const row of this.rows) for (const c of row.cells) {
      if (c.col !== col || !c.inner.includes('<f')) continue;
      const inner = c.inner.replace(/(<f(?:\s[^>]*)?>)([\s\S]*?)(<\/f>)/g, (_m, o: string, body: string, e: string) => o + growColFormula(body, this.name, true, last, to) + e);
      if (inner !== c.inner) { c.inner = inner; n++; }
    }
    return n;
  }
  // Τύποι σε αυτό το φύλλο που δείχνουν σε στήλες ενός άλλου φύλλου που μετακινήθηκαν
  shiftForeignCols(sheet: string, after: number, n: number) {
    for (const row of this.rows) for (const c of row.cells) if (c.inner.includes('<f')) c.inner = shiftCellFormulasCols(c.inner, sheet, false, after, n);
  }
  private shiftColXml(xml: string, after: number, n: number) {
    return xml
      .replace(/<dimension ref="([^"]+)"/, (_m, r) => `<dimension ref="${shiftColRef(r, after, n)}"`)
      .replace(/(<conditionalFormatting[^>]*sqref=")([^"]+)"/g, (_m, p, r) => p + shiftColRef(r, after, n) + '"')
      .replace(/(<dataValidation[^>]*sqref=")([^"]+)"/g, (_m, p, r) => p + shiftColRef(r, after, n) + '"')
      .replace(/(<hyperlink\b[^>]*\sref=")([^"]+)"/g, (_m, p, r) => p + shiftColRef(r, after, n) + '"')
      .replace(/(<autoFilter\b[^>]*\sref=")([^"]+)"/g, (_m, p, r) => p + shiftColRef(r, after, n) + '"')
      .replace(/(<xm:sqref>)([^<]+)(<\/xm:sqref>)/g, (_m, a, r, b) => a + shiftColRef(r, after, n) + b)
      .replace(/<colBreaks\b[\s\S]*?<\/colBreaks>/g, blk => blk.replace(/<brk id="(\d+)"/g, (_m, c) => `<brk id="${Number(c) > after ? Number(c) + n : c}"`));
  }
  // Τύποι σε αυτό το φύλλο που δείχνουν σε γραμμές ενός άλλου φύλλου που μετακινήθηκαν
  shiftForeign(sheet: string, after: number, n: number) {
    for (const row of this.rows) for (const c of row.cells) if (c.inner.includes('<f')) c.inner = shiftCellFormulas(c.inner, sheet, false, after, n);
  }
  private shiftXmlRefs(xml: string, after: number, n: number) {
    return xml
      .replace(/<dimension ref="([^"]+)"/, (_m, r) => `<dimension ref="${shiftRef(r, after, n)}"`)
      .replace(/(<conditionalFormatting[^>]*sqref=")([^"]+)"/g, (_m, p, r) => p + shiftRef(r, after, n) + '"')
      .replace(/(<dataValidation[^>]*sqref=")([^"]+)"/g, (_m, p, r) => p + shiftRef(r, after, n) + '"')
      .replace(/(<hyperlink\b[^>]*\sref=")([^"]+)"/g, (_m, p, r) => p + shiftRef(r, after, n) + '"')
      .replace(/(<autoFilter\b[^>]*\sref=")([^"]+)"/g, (_m, p, r) => p + shiftRef(r, after, n) + '"')
      .replace(/(<xm:sqref>)([^<]+)(<\/xm:sqref>)/g, (_m, a, r, b) => a + shiftRef(r, after, n) + b)
      .replace(/<brk id="(\d+)"/g, (_m, r) => `<brk id="${Number(r) > after ? Number(r) + n : r}"`);
  }

  toXml(): string {
    const rows = this.rows.map(r => {
      if (!r.cells.length) return `<row${r.attrs}/>`;
      return `<row${r.attrs}>` + r.cells.map(c => (c.selfClose && !c.inner ? `<c${c.attrs}/>` : `<c${c.attrs}>${c.inner}</c>`)).join('') + '</row>';
    }).join('');
    return this.head + rows + this.tail;
  }
}

// Ημερομηνίες: αριθμός ημερών από 30/12/1899 (ή 1/1/1904 σε παλιά αρχεία Mac)
const DAY = 86400000;
const EPOCH = Date.UTC(1899, 11, 30), EPOCH_1904 = Date.UTC(1904, 0, 1);
// y1904: το βιβλίο μετρά από 1/1/1904 (Workbook.date1904), όπως στην ανάγνωση
export const toSerial = (iso: string, y1904 = false) => { const [y, m, d] = iso.split('-').map(Number); return Math.round((Date.UTC(y, m - 1, d) - (y1904 ? EPOCH_1904 : EPOCH)) / DAY); };
// Ενσωματωμένες μορφές ημερομηνίας του Excel και δικές μας με d/y μέσα (όχι μόνο ώρα)
const DATE_IDS = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 45, 46, 47, 50, 51, 52, 53, 54, 55, 56, 57, 58]);
const isDateCode = (code: string) => /[dy]/i.test(code.replace(/"[^"]*"/g, '').replace(/\\./g, '').replace(/\[[^\]]*\]/g, ''));
export const unesc = (t: string) => t.indexOf('&') < 0 ? t : t.replace(/&#(\d+);/g, (_m, n) => String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_m, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
export const texts = (xml: string) => [...xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').matchAll(/<t(?:\s[^>]*)?\/>|<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(m => unesc(m[1] || '')).join('');
export type XlValue = string | number | boolean | Date | null;
// Σειρά των ιδιοτήτων μέσα στο <rPr>, όπως τις γράφει ο Excel
const RPR_ORDER = ['b', 'i', 'strike', 'condense', 'extend', 'outline', 'shadow', 'u', 'vertAlign', 'sz', 'color', 'rFont', 'family', 'charset', 'scheme'];
const FONT_ORDER = ['b', 'i', 'strike', 'condense', 'extend', 'outline', 'shadow', 'u', 'vertAlign', 'sz', 'color', 'name', 'family', 'charset', 'scheme'];
// Το <xf> με αλλαγμένη στοίχιση (set), ή με νέα στοίχιση set+fresh αν δεν είχε καθόλου
function withAlign(x: string, set: Record<string, string>, fresh: Record<string, string> = {}): string {
  const open = x.slice(0, x.indexOf('>') + 1).replace(/\/>$/, '>');
  const body = x.endsWith('/>') ? '' : x.slice(x.indexOf('>') + 1, x.lastIndexOf('</xf>'));
  const al = /<alignment\b[^>]*?\/?>(?:<\/alignment>)?/.exec(body)?.[0];
  const fixed = Object.entries(al ? set : { ...set, ...fresh }).reduce((a, [k, v]) => setAttr(a, k, v), al ? al.replace(/\/?>(<\/alignment>)?$/, '') : '<alignment') + '/>';
  return setAttr(open.slice(0, -1), 'applyAlignment', '1') + '>' + (al ? body.replace(al, fixed) : fixed + body) + '</xf>';
}

// Εικόνα σε φύλλο: oneCellAnchor στο κελί (col0, row0 από 0) με μετατόπιση σε EMU και μέγεθος σε px
export interface PicIn { bytes: Uint8Array; ext: 'png' | 'jpg'; col0: number; colOff: number; row0: number; rowOff: number; w: number; h: number; name?: string; tag?: string }   // tag: σε ποιο κομμάτι του χαρτιού ανήκει ('head', 'date'): ακολουθεί τις μετακινήσεις του (layout.ts)
export class Workbook {
  private sheets = new Map<string, Sheet>();
  private names: { name: string; path: string }[] = [];
  private sst: string[] | null = null;
  private styles: { xml: string; fmt: number[]; codes: Map<number, string>; dirty: boolean; made: Map<number, number>; wrapped: Map<number, number>; centered: Map<number, number>; grayed?: Map<number, number>; fitted?: Map<string, number>; parted?: Map<string, number> } | null = null;
  // Οι στήλες των πινάκων φαρδαίνουν όσο χρειάζεται στην αποθήκευση (fitSheet): στα αρχεία που φτιάχνει η εφαρμογή και σε όσα
  // το ζητά ο καλών. Όχι στη ΗΚΑΙ: η διάταξη του εντύπου είναι σταθερή και οι στήλες της μοιράζονται πολλούς πίνακες.
  widen = false;
  keepSize = false;   // έντυπο με «Σταθερό μέγεθος γραμμάτων»: ό,τι γράφεται δεν μικραίνει (fitText keep), αναδιπλώνεται και ψηλώνει η γραμμή
  private constructor(private zip: JSZip, private workbookXml: string) {}

  static async open(buf: Buffer | Uint8Array): Promise<Workbook> {
    const zip = await JSZip.loadAsync(buf);
    const wbXml = await zip.file('xl/workbook.xml')!.async('string');
    const rels = await zip.file('xl/_rels/workbook.xml.rels')!.async('string');
    const wb = new Workbook(zip, wbXml);
    const relMap = new Map<string, string>();
    for (const m of rels.matchAll(/<Relationship\b[^>]*>/g)) {
      const id = attr(m[0], 'Id'), target = attr(m[0], 'Target');
      if (id && target) relMap.set(id, target.startsWith('/') ? target.slice(1) : 'xl/' + target);
    }
    for (const m of wbXml.matchAll(/<sheet\b[^>]*>/g)) {
      const name = attr(m[0], 'name')!.replace(/&amp;/g, '&');
      const rid = attr(m[0], 'r:id')!;
      wb.names.push({ name, path: relMap.get(rid)! });
    }
    return wb;
  }

  async sheet(nameOrIndex: string | number): Promise<Sheet> {
    const e = typeof nameOrIndex === 'number' ? this.names[nameOrIndex] : this.names.find(x => x.name === nameOrIndex);
    if (!e) throw new Error('Δεν υπάρχει φύλλο ' + nameOrIndex + ' στο template');
    let s = this.sheets.get(e.path);
    if (!s) {
      s = new Sheet(e.name, e.path, await this.zip.file(e.path)!.async('string')); s.sst = await this.sharedStrings(); this.sheets.set(e.path, s);
      for (const x of this.moved) if (x.sheet !== e.name) s.shiftForeign(x.sheet, x.after, x.n);
      for (const x of this.movedCols) if (x.sheet !== e.name) s.shiftForeignCols(x.sheet, x.after, x.n);
    }
    return s;
  }
  // Γραμμές που μπήκαν σε φύλλα: οι τύποι των άλλων φύλλων που δείχνουν εκεί ακολουθούν (και όσων φορτωθούν αργότερα)
  private moved: { sheet: string; after: number; n: number }[] = [];
  private movedCols: { sheet: string; after: number; n: number }[] = [];   // το ίδιο για στήλες (Sheet.insertCols)
  // Εικόνες που θα γραφτούν στην αποθήκευση (xl/drawings): η θέση είναι η τελική, οπότε προστίθενται αφού μπουν όλες οι γραμμές
  private pics: { sheet: Sheet; p: PicIn; rid: string | null }[] = [];
  addPicture(ws: Sheet, p: PicIn) { this.pics.push({ sheet: ws, p, rid: null }); }
  // Οι εικόνες που περιμένουν αποθήκευση σε ένα φύλλο, με το σημάδι τους· movePics: η θέση τους αλλάζει μαζί με το κομμάτι που ανήκουν
  picsOf(ws: Sheet, tag: string): PicIn[] { return this.pics.filter(x => x.sheet === ws && x.p.tag === tag).map(x => x.p); }
  movePics(ws: Sheet, tag: string, dr: number, dc: number) { for (const p of this.picsOf(ws, tag)) { p.row0 = Math.max(0, p.row0 + dr); p.col0 = Math.max(0, p.col0 + dc); } }
  shiftForeign(from: Sheet, after: number, n: number) {
    this.moved.push({ sheet: from.name, after, n });
    for (const x of this.pics) if (x.sheet === from && x.p.row0 >= after) x.p.row0 += n;   // γραμμές που μπαίνουν πάνω από εικόνα που περιμένει: κατεβαίνει
    for (const s of this.sheets.values()) if (s !== from) s.shiftForeign(from.name, after, n);
  }
  // Στήλες που μπήκαν σε φύλλο: οι τύποι των άλλων φύλλων που δείχνουν εκεί ακολουθούν (και όσων φορτωθούν αργότερα), και οι εικόνες που περιμένουν
  shiftForeignCols(from: Sheet, after: number, n: number) {
    this.movedCols.push({ sheet: from.name, after, n });
    for (const x of this.pics) if (x.sheet === from && x.p.col0 >= after) x.p.col0 += n;
    for (const s of this.sheets.values()) if (s !== from) s.shiftForeignCols(from.name, after, n);
  }
  // Νέες γραμμές στο τέλος της λίστας του φύλλου ws: οι τύποι (σε αυτό και στα άλλα φύλλα) που μετράνε ως τον
  // τελευταίο της λίστας μετράνε και τους νέους. Πόσοι τύποι άλλαξαν.
  async growRanges(ws: Sheet, from: number, last: number, to: number): Promise<number> {
    let n = ws.growFormulas(ws.name, from, last, to);
    for (const e of this.names) {
      if (e.name === ws.name) continue;
      if (!this.sheets.has(e.path)) {
        const xml = await this.zip.file(e.path)?.async('string'); if (!xml || !xml.includes('<f')) continue;
        const plain = unesc(xml); if (!plain.includes(ws.name + '!') && !plain.includes(ws.name.replace(/'/g, "''") + "'!")) continue;
      }
      n += (await this.sheet(e.name)).growFormulas(ws.name, from, last, to);
    }
    return n;
  }
  // Κείμενα του template που αλλάζουν (π.χ. οι λέξεις της μονάδας: «ΔΚΤΗΣ ΙΛΗΣ» → «ΔΚΤΗΣ ΛΟΧΟΥ»): ξαναγράφονται μόνο
  // αυτά, με τους κανόνες κάθε γραμμένου κελιού (κεφαλαία, να χωράει). Τύποι και αριθμοί μένουν. Πόσα κελιά άλλαξαν.
  async mapTexts(fn: (s: string) => string): Promise<number> {
    const sst = await this.sharedStrings(); let n = 0;
    for (const e of this.names) {
      const ws = await this.sheet(e.name); const todo: [string, string][] = [];
      for (const c of ws.cells()) {
        if (c.inner.includes('<f')) continue;
        const v = c.t === 's' ? sst[Number(/<v>(\d+)<\/v>/.exec(c.inner)?.[1] ?? -1)] : c.t === 'inlineStr' ? texts(c.inner) : null;
        if (!v) continue;
        const w = fn(v); if (w !== v) todo.push([colName(c.c) + c.r, w]);
      }
      for (const [ref, w] of todo) ws.set(ref, w);
      n += todo.length;
    }
    return n;
  }
  // Κατάσταση κάθε φύλλου: ορατό, κρυφό ή «πολύ κρυφό» (δεν ανοίγει από το Excel χωρίς μακροεντολή)
  sheetStates(): Record<string, 'visible' | 'hidden' | 'veryHidden'> {
    const out: Record<string, 'visible' | 'hidden' | 'veryHidden'> = {};
    for (const m of this.workbookXml.matchAll(/<sheet\b[^>]*>/g)) {
      const name = unesc(attr(m[0], 'name') || ''); const st = attr(m[0], 'state');
      out[name] = st === 'hidden' ? 'hidden' : st === 'veryHidden' ? 'veryHidden' : 'visible';
    }
    return out;
  }
  // Ονόματα του βιβλίου (π.χ. λίστες που χρησιμοποιούν οι έλεγχοι δεδομένων): όνομα → αναφορά
  definedNameMap(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const m of this.workbookXml.matchAll(/<definedName\b([^>]*)>([^<]*)<\/definedName>/g)) { const n = attr(m[1], 'name'); if (n && !/^_xlnm\./.test(n) && attr(m[1], 'localSheetId') == null) out[n] = unesc(m[2]); }
    return out;
  }
  sheetNames() { return this.names.map(x => x.name); }
  get date1904() { return /<workbookPr\b[^>]*date1904="(1|true)"/.test(this.workbookXml); }
  hasSheet(name: string) { return this.names.some(x => x.name === name); }

  private async sharedStrings(): Promise<string[]> {
    if (this.sst) return this.sst;
    const f = this.zip.file('xl/sharedStrings.xml') || this.zip.file(/sharedStrings\.xml$/i)[0];
    const xml = f ? await f.async('string') : '';
    this.sst = [...xml.matchAll(/<si>([\s\S]*?)<\/si>|<si\/>/g)].map(m => texts(m[1] || ''));
    return this.sst;
  }
  private async loadStyles() {
    if (this.styles) return this.styles;
    const f = this.zip.file('xl/styles.xml');
    const xml = f ? await f.async('string') : '';
    const codes = new Map<number, string>();
    for (const m of xml.matchAll(/<numFmt\b[^>]*>/g)) { const id = attr(m[0], 'numFmtId'), code = attr(m[0], 'formatCode'); if (id) codes.set(Number(id), unesc(code || '')); }
    const xfs = /<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/.exec(xml)?.[1] || '';
    const fmt = [...xfs.matchAll(/<xf\b[^>]*?(?:\/>|>[\s\S]*?<\/xf>)/g)].map(m => Number(attr(m[0].slice(0, m[0].indexOf('>') + 1), 'numFmtId') || 0));
    this.styles = { xml, fmt, codes, dirty: false, made: new Map(), wrapped: new Map(), centered: new Map() };
    return this.styles;
  }
  async isDateStyle(s: number | null): Promise<boolean> {
    if (s == null) return false;
    const st = await this.loadStyles(); const id = st.fmt[s];
    if (id == null) return false;
    return DATE_IDS.has(id) || (st.codes.has(id) && isDateCode(st.codes.get(id)!));
  }
  // Στυλ με μορφή ημερομηνίας ημέρα/μήνας/έτος που κρατά πλαίσια και γραμματοσειρά του κελιού. Η «σύντομη ημερομηνία
  // των Windows» (numFmtId 14) δεν αρκεί: σε Windows με αγγλικές ρυθμίσεις φαίνεται μήνας/ημέρα. Δική σου άλλη μορφή
  // ημερομηνίας στο κελί (π.χ. «d/m/yy») μένει όπως είναι.
  async dateStyle(base: number | null): Promise<number> {
    const b = base ?? 0;
    const st = await this.loadStyles();
    if (await this.isDateStyle(b) && st.fmt[b] !== 14) return b;
    const id = String(this.dmyFmt());
    return this.xfLike(b, st.made, src => {
      const open = src.slice(0, src.indexOf('>') + 1).replace(/\/>$/, '>').replace(/>$/, '');
      const rest = src.endsWith('/>') ? '/>' : src.slice(src.indexOf('>'));
      return setAttr(setAttr(open, 'numFmtId', id), 'applyNumberFormat', '1') + rest;
    });
  }
  // Η μορφή «dd/mm/yyyy» στο styles.xml: η υπάρχουσα αν την έχει ήδη το βιβλίο, αλλιώς νέα (από 164, όπως ο Excel)
  private dmyFmt(): number {
    const st = this.styles!;
    for (const [id, code] of st.codes) if (/^dd\/mm\/yyyy(;@)?$/i.test(code)) return id;
    const id = Math.max(163, ...st.codes.keys()) + 1;
    const nf = '<numFmt numFmtId="' + id + '" formatCode="dd/mm/yyyy"/>';
    const m = /<numFmts\b[^>]*?(\/>|>)/.exec(st.xml);
    if (m) {
      const n = (st.xml.match(/<numFmt\b/g) || []).length + 1;
      const open = setAttr(m[0].replace(/\/?>$/, ''), 'count', String(n)) + '>';
      st.xml = st.xml.replace(m[0], m[1] === '/>' ? open + nf + '</numFmts>' : open + nf);
    } else st.xml = st.xml.replace(/(<styleSheet\b[^>]*>)/, '$1<numFmts count="1">' + nf + '</numFmts>');
    st.codes.set(id, 'dd/mm/yyyy'); st.dirty = true;
    return id;
  }
  private xfList(xml: string): string[] {
    const m = /<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/.exec(xml);
    return m ? [...m[1].matchAll(/<xf\b[^>]*?(?:\/>|>[\s\S]*?<\/xf>)/g)].map(x => x[0]) : [];
  }
  // Στυλ όπως το b με μία αλλαγή (edit)· cache: ήδη φτιαγμένα ανά b
  private async xfLike(b: number, cache: Map<number, number>, edit: (xf: string) => string): Promise<number> {
    const st = await this.loadStyles();
    if (cache.has(b)) return cache.get(b)!;
    const m = /(<cellXfs\b[^>]*>)([\s\S]*?)(<\/cellXfs>)/.exec(st.xml);
    if (!m) return b;
    const all = this.xfList(st.xml);
    const idx = this.addXf(edit(all[b] || '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'));
    cache.set(b, idx); return idx;
  }
  // Το στυλ στο cellXfs: το ίδιο αν υπάρχει ήδη (αλλιώς το styles.xml μεγάλωνε σε κάθε εγγραφή), αλλιώς νέο στο τέλος
  private addXf(xf: string): number {
    const st = this.styles!; const m = /(<cellXfs\b[^>]*>)([\s\S]*?)(<\/cellXfs>)/.exec(st.xml);
    if (!m) return 0;
    const all = this.xfList(st.xml); const had = all.indexOf(xf);
    if (had >= 0) return had;
    const idx = all.length;
    st.xml = st.xml.replace(m[0], setAttr(m[1].slice(0, -1), 'count', String(idx + 1)) + '>' + m[2] + xf + m[3]);
    st.fmt.push(Number(attr(xf.slice(0, xf.indexOf('>') + 1), 'numFmtId') || 0)); st.dirty = true;
    return idx;
  }
  // Στοιχεία ενός πίνακα του styles.xml (fonts, borders…): η λίστα και πού βρίσκεται
  private part(tag: 'fonts' | 'fills' | 'borders'): { items: string[]; add: (x: string) => number } {
    const st = this.styles!; const one = tag.slice(0, -1);
    const m = new RegExp('(<' + tag + '\\b[^>]*>)([\\s\\S]*?)(</' + tag + '>)').exec(st.xml);
    const items = m ? [...m[2].matchAll(new RegExp('<' + one + '\\b[^>]*?(?:/>|>[\\s\\S]*?</' + one + '>)', 'g'))].map(x => x[0]) : [];
    return { items, add: (x: string) => {
      const had = items.indexOf(x); if (had >= 0) return had;
      if (!m) { st.xml = st.xml.replace(/(<styleSheet\b[^>]*>(?:<numFmts\b[\s\S]*?<\/numFmts>)?)/, `$1<${tag} count="1">${x}</${tag}>`); st.dirty = true; return 0; }
      st.xml = st.xml.replace(m[0], setAttr(m[1].slice(0, -1), 'count', String(items.length + 1)) + '>' + m[2] + x + m[3]); st.dirty = true;
      return items.length;
    } };
  }
  // Γραμματοσειρά όπως η id (ή η βασική του βιβλίου) με αλλαγές: άλλο όνομα, μέγεθος, έντονη, πλάγια, υπογράμμιση
  private fontLike(id: number, o: { name?: string; sz?: number; b?: boolean; i?: boolean; u?: boolean }): number {
    const fonts = this.part('fonts'); const base = fonts.items[id] || fonts.items[0] || '<font><sz val="11"/><name val="Calibri"/></font>';
    const parts = new Map<string, string>();
    for (const m of base.replace(/^<font\b[^>]*>/, '').matchAll(/<(\w+)\b[^>]*?(?:\/>|>[\s\S]*?<\/\1>)/g)) parts.set(m[1], m[0]);
    // άλλη γραμματοσειρά: χωρίς την οικογένεια και το θέμα της παλιάς (με scheme το Excel δείχνει τη γραμματοσειρά του θέματος)
    if (o.name) { parts.set('name', `<name val="${esc(o.name)}"/>`); parts.delete('family'); parts.delete('scheme'); }
    if (o.b) parts.set('b', '<b/>'); else if (o.b === false) parts.delete('b');
    if (o.i) parts.set('i', '<i/>'); else if (o.i === false) parts.delete('i');
    if (o.u) parts.set('u', '<u/>'); else if (o.u === false) parts.delete('u');
    if (o.sz) parts.set('sz', `<sz val="${o.sz}"/>`);
    return fonts.add('<font>' + FONT_ORDER.map(k => parts.get(k) || '').join('') + '</font>');
  }
  // Λεπτό πλαίσιο γύρω από το κελί
  private thinBorder(): number {
    const b = this.part('borders');
    const i = b.items.findIndex(x => ['left', 'right', 'top', 'bottom'].every(s => new RegExp('<' + s + ' style="thin"').test(x)) && !/<diagonal style=/.test(x));
    return i >= 0 ? i : b.add('<border><left style="thin"/><right style="thin"/><top style="thin"/><bottom style="thin"/><diagonal/></border>');
  }
  // Στυλ για πίνακα που φτιάχνει η εφαρμογή (νέο αρχείο ή νέο φύλλο): τίτλος έντονος και 2 μεγέθη μεγαλύτερος, στο
  // κέντρο, επικεφαλίδες έντονες με πλαίσιο, τιμές με πλαίσιο. Γράμματα και στοίχιση από τις Ρυθμίσεις › Γράμματα Excel,
  // μέγεθος, έντονα, πλάγια και υπογράμμιση ανά κομμάτι (tablePart).
  async tableStyle(kind: 'title' | 'head' | 'data', look: XlLook): Promise<number> {
    await this.loadStyles();
    const font = this.fontLike(0, { name: look.font, ...tablePart(look, kind) });
    const border = kind === 'title' ? 0 : this.thinBorder();
    return this.addXf(`<xf numFmtId="0" fontId="${font}" fillId="0" borderId="${border}" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="${kind === 'title' ? 'center' : look.h}" vertical="${look.v}"${kind === 'head' ? ' wrapText="1"' : ''}/></xf>`);
  }
  // Στυλ όπως το base με άλλο μέγεθος, έντονα, πλάγια ή υπογράμμιση (κεφαλίδα και υπογραφές των εντύπων: Ρυθμίσεις › Γράμματα Excel).
  // Κρατά γραμματοσειρά, πλαίσια, στοίχιση και γέμισμα του κελιού.
  async partStyle(base: number | null, o: XlPart): Promise<number> {
    const st = await this.loadStyles(); st.parted = st.parted || new Map();
    const b = base ?? 0; const key = b + ':' + JSON.stringify([o.sz, o.b, o.i, o.u]);
    if (st.parted.has(key)) return st.parted.get(key)!;
    let x = this.xfList(st.xml)[b] || '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>';
    const fid = this.fontLike(Number(attr(x.slice(0, x.indexOf('>') + 1), 'fontId') || 0), { sz: o.sz, b: o.b, i: o.i, u: o.u });
    x = x.replace(/^<xf\b[^>]*?(?=\/?>)/, a => setAttr(setAttr(a, 'fontId', String(fid)), 'applyFont', '1'));
    const idx = this.addXf(x); st.parted.set(key, idx); return idx;
  }
  // Στυλ όπως το base, με γκρι φόντο (ΣΚ και αργίες στον έλεγχο υπηρεσιών)
  async grayed(base: number): Promise<number> {
    const st = await this.loadStyles();
    const fill = this.part('fills').add('<fill><patternFill patternType="solid"><fgColor rgb="FFD9D9D9"/><bgColor indexed="64"/></patternFill></fill>');
    st.grayed = st.grayed || new Map();
    return this.xfLike(base, st.grayed, x => x.replace(/^<xf\b[^>]*?(?=\/?>)/, a => setAttr(setAttr(a, 'fillId', String(fill)), 'applyFill', '1')));
  }
  // Στυλ όπως το base, στο κέντρο (οριζόντια): για τίτλο που συγχωνεύεται πάνω από τον πίνακα
  async centered(base: number | null): Promise<number> {
    const st = await this.loadStyles();
    return this.xfLike(base ?? 0, st.centered, x => withAlign(x, { horizontal: 'center', vertical: 'center' }));
  }

  // Στυλ όπως το base με άλλη στοίχιση, έντονα ή μορφή αριθμού («0%», «0.0%»): οι πίνακες τιμών των Έντυπα παίρνουν τη μορφή των κελιών του πίνακα
  async like(base: number | null, o: { h?: 'left' | 'center' | 'right'; b?: boolean; fmt?: string; wrap?: boolean }): Promise<number> {
    const st = await this.loadStyles();
    let x = this.xfList(st.xml)[base ?? 0] || '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>';
    const open = (a: (head: string) => string) => { x = x.replace(/^<xf\b[^>]*?(?=\/?>)/, a); };
    if (o.b != null) { const fid = this.fontLike(Number(attr(x.slice(0, x.indexOf('>') + 1), 'fontId') || 0), { b: o.b }); open(a => setAttr(setAttr(a, 'fontId', String(fid)), 'applyFont', '1')); }
    if (o.fmt) { const id = o.fmt === '0%' ? 9 : this.fmtFor(o.fmt); open(a => setAttr(setAttr(a, 'numFmtId', String(id)), 'applyNumberFormat', '1')); }
    if (o.h || o.wrap) x = withAlign(x, { ...(o.h ? { horizontal: o.h } : {}), ...(o.wrap ? { wrapText: '1' } : {}) }, { vertical: 'center' });
    return this.addXf(x);
  }
  // Στυλ από απλές επιλογές, για πρότυπα που φτιάχνει η εφαρμογή (Έντυπα › «Φτιάξ' το εδώ»): γραμματοσειρά της βάσης του
  // βιβλίου σε μέγεθος sz (έντονη, πλάγια, υπογραμμισμένη), γέμισμα (rgb χωρίς #), λεπτό πλαίσιο και στοίχιση. Ίδιες επιλογές → ίδιο στυλ.
  async style(o: { font?: string; sz?: number; b?: boolean; i?: boolean; u?: boolean; fill?: string; border?: boolean; h?: 'left' | 'center' | 'right'; v?: 'top' | 'center' | 'bottom'; wrap?: boolean }): Promise<number> {
    await this.loadStyles();
    const font = this.fontLike(0, { name: o.font, sz: o.sz, b: o.b, i: o.i, u: o.u });
    const fill = o.fill ? this.part('fills').add(`<fill><patternFill patternType="solid"><fgColor rgb="FF${o.fill.toUpperCase()}"/><bgColor indexed="64"/></patternFill></fill>`) : 0;
    const border = o.border ? this.thinBorder() : 0;
    const al = [o.h && `horizontal="${o.h}"`, `vertical="${o.v || 'center'}"`, o.wrap && 'wrapText="1"'].filter(Boolean).join(' ');
    return this.addXf(`<xf numFmtId="0" fontId="${font}" fillId="${fill}" borderId="${border}" xfId="0" applyFont="1"${fill ? ' applyFill="1"' : ''}${border ? ' applyBorder="1"' : ''} applyAlignment="1"><alignment ${al}/></xf>`);
  }
  // Γραμμές που επαναλαμβάνονται σε κάθε τυπωμένη σελίδα (Print_Titles), αν το φύλλο δεν έχει ήδη· false: είχε
  setPrintTitles(sheet: string, r1: number, r2: number, force = false): boolean {
    const i = this.names.findIndex(x => x.name === sheet); if (i < 0) return false;
    if (force) this.workbookXml = this.workbookXml.replace(/<definedName\b[^>]*>[^<]*<\/definedName>/g, m => (attr(m, 'name') === '_xlnm.Print_Titles' && attr(m, 'localSheetId') === String(i) ? '' : m));
    if ([...this.workbookXml.matchAll(/<definedName\b([^>]*)>/g)].some(m => attr(m[1], 'name') === '_xlnm.Print_Titles' && attr(m[1], 'localSheetId') === String(i))) return false;
    const dn = `<definedName name="_xlnm.Print_Titles" localSheetId="${i}">'${esc(sheet).replace(/'/g, '&apos;&apos;')}'!$${r1}:$${r2}</definedName>`;
    if (/<definedNames>/.test(this.workbookXml)) this.workbookXml = this.workbookXml.replace('<definedNames>', '<definedNames>' + dn);
    else this.workbookXml = this.workbookXml.replace('</sheets>', '</sheets><definedNames>' + dn + '</definedNames>');
    return true;
  }
  // Σβήνει τις γραμμές τίτλων (Print_Titles) του φύλλου όταν είναι μόνο η γραμμή r (π.χ. επικεφαλίδα που κρύφτηκε)
  dropPrintTitles(sheet: string, r: number): boolean {
    const i = this.names.findIndex(x => x.name === sheet); if (i < 0) return false;
    let gone = false;
    this.workbookXml = this.workbookXml.replace(/<definedName\b([^>]*)>([^<]*)<\/definedName>/g, (m, a: string, b: string) => {
      if (attr(a, 'name') !== '_xlnm.Print_Titles' || attr(a, 'localSheetId') !== String(i) || !new RegExp('!\\$' + r + ':\\$' + r + '$').test(unesc(b))) return m;
      gone = true; return '';
    });
    return gone;
  }
  // Στυλ όπως το base με άλλο μέγεθος γραμμάτων ή/και αναδίπλωση (κρατά πλαίσια, στοίχιση, γέμισμα, μορφή αριθμού)
  private fitStyle(base: number, fontId: number, sz: number | null, wrap: boolean): number {
    const st = this.styles!; st.fitted = st.fitted || new Map();
    const key = base + ':' + sz + ':' + wrap; if (st.fitted.has(key)) return st.fitted.get(key)!;
    let x = this.xfList(st.xml)[base] || '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>';
    if (sz != null) { const fid = this.fontLike(fontId, { sz }); x = x.replace(/^<xf\b[^>]*?(?=\/?>)/, a => setAttr(setAttr(a, 'fontId', String(fid)), 'applyFont', '1')); }
    if (wrap) x = withAlign(x, { wrapText: '1' });
    const idx = this.addXf(x); st.fitted.set(key, idx); return idx;
  }
  // Τελευταία στήλη της περιοχής εκτύπωσης του φύλλου (Infinity αν δεν έχει)
  printLastCol(sheet: string): number {
    const i = this.names.findIndex(x => x.name === sheet);
    const m = [...this.workbookXml.matchAll(/<definedName\b([^>]*)>([^<]*)<\/definedName>/g)].find(x => attr(x[1], 'name') === '_xlnm.Print_Area' && attr(x[1], 'localSheetId') === String(i));
    if (!m) return Infinity;
    const cols = [...unesc(m[2]).matchAll(/!\$?([A-Z]+)\$?\d+(?::\$?([A-Z]+)\$?\d+)?/g)].map(x => colNum(x[2] || x[1]));
    return cols.length ? Math.max(...cols) : Infinity;
  }
  // Ό,τι έγραψε η εφαρμογή πρέπει να φαίνεται ολόκληρο μέσα στο κελί του (ή στη συγχώνευση), χωρίς να κόβεται ή να
  // βγαίνει πάνω σε άλλα κελιά, πλαίσια ή έξω από την περιοχή εκτύπωσης (Michael, 18/10). Η διάταξη του εντύπου μένει ίδια:
  // λίγο μικρότερα γράμματα ή αναδίπλωση στο ύψος που έχει, και μόνο αν δεν φτάνει ψηλώνει η γραμμή (fitText).
  // Κείμενο χωρίς πλαίσιο στοιχισμένο αριστερά απλώνεται, όπως στο Excel, στα άδεια κελιά δεξιά του ως την άκρη της εκτύπωσης.
  private async fitSheet(ws: Sheet, refs: Iterable<string>): Promise<void> {
    const st = await this.loadStyles();
    const xfs = this.xfList(st.xml); const fonts = this.part('fonts').items; const borders = this.part('borders').items;
    // ανά στυλ μία φορά (fontOf: αντίγραφο, γιατί τα κελιά με πλούσιο κείμενο αλλάζουν το μέγεθος)
    const fontMemo = new Map<number, FontSpec>(), infoMemo = new Map<number, ReturnType<typeof info0>>();
    const fontOf = (i: number): FontSpec => { let f = fontMemo.get(i); if (!f) { f = fontOf0(i); fontMemo.set(i, f); } return { ...f }; };
    const info = (s: number | null) => { const k = s ?? 0; let x = infoMemo.get(k); if (!x) { x = info0(k); infoMemo.set(k, x); } return x; };
    const fontOf0 = (i: number): FontSpec => {
      const f = fonts[i] ?? fonts[0] ?? '';
      return { name: attr(/<name\b[^>]*>/.exec(f)?.[0] || '', 'val') || 'Calibri', sz: Number(attr(/<sz\b[^>]*>/.exec(f)?.[0] || '', 'val') || 11), b: /<b\/>|<b val="(1|true)"\/>/.test(f) };
    };
    const info0 = (s: number | null) => {
      const x = xfs[s ?? 0] || ''; const open = x.slice(0, x.indexOf('>') + 1); const al = /<alignment\b[^>]*>/.exec(x)?.[0] || '';
      const bd = borders[Number(attr(open, 'borderId') || 0)] || '';
      return { fontId: Number(attr(open, 'fontId') || 0), h: attr(al, 'horizontal') || 'general', wrap: /^(1|true)$/.test(attr(al, 'wrapText') || ''),
        rot: Number(attr(al, 'textRotation') || 0), l: /<(left|start)\b[^>]*\sstyle="/.test(bd), r: /<(right|end)\b[^>]*\sstyle="/.test(bd) };
    };
    const mdw = digitPx(fontOf(0));
    const colPx = (c: number) => Math.floor(ws.colWidth(c) * mdw);
    const merges = ws.merges(); const top = new Map<string, typeof merges[number]>(); const inside = new Set<string>();
    for (const m of merges) for (let r = m.r1; r <= m.r2; r++) for (let c = m.c1; c <= m.c2; c++) (r === m.r1 && c === m.c1 ? top.set(colName(c) + r, m) : inside.add(colName(c) + r));
    const last = Math.min(this.printLastCol(ws.name), ws.lastCol());
    const sst = await this.sharedStrings();
    const textOf = async (x: { t: string | null; s: number | null; inner: string }): Promise<{ t: string; num: boolean } | null> => {
      if (x.t === 'inlineStr') return { t: texts(x.inner), num: false };
      if (x.t === 's') return { t: sst[Number(/<v>([^<]*)<\/v>/.exec(x.inner)?.[1])] ?? '', num: false };
      if (x.t == null || x.t === 'n') { const v = /<v>([^<]*)<\/v>/.exec(x.inner)?.[1]; if (v == null || v === '') return null; return { t: (await this.isDateStyle(x.s)) ? '00/00/0000' : String(Number(v)), num: true }; }
      return null;
    };
    const list = [...refs];
    // Στήλες πίνακα όσο φαρδιές χρειάζεται (Michael, 20/10: «να φαίνεται πλήρως και το όνομα της στήλης και οι τιμές όλων»):
    // κελί με πλαίσιο → η στήλη του μεγαλώνει ώστε επικεφαλίδα και τιμές να χωρούν σε μία γραμμή, ως
    // WIDE_MAX χαρακτήρες. Δεν στενεύει ποτέ. Ό,τι ξεπερνά το όριο μικραίνει λίγο ή αναδιπλώνεται, όπως πριν.
    if (this.widen) {
      const need = new Map<number, number>(); const wide: { c1: number; c2: number; px: number }[] = [];
      for (const ref of list) {
        if (inside.has(ref)) continue;
        const x = ws.raw(ref); if (!x || x.inner.includes('<f')) continue;
        const k = info(x.s); if (k.rot || !(k.l || k.r)) continue;
        const v = await textOf(x); if (!v || !v.t.trim()) continue;
        const { c, r } = splitRef(ref); if (ws.rowHidden(r)) continue;
        const font = fontOf(k.fontId);
        if (x.t === 'inlineStr' && x.inner.includes('<r>')) { const sz = Number(/<sz val="([^"]*)"\/>/.exec(x.inner)?.[1]); if (sz > 0) font.sz = sz; }
        const px = Math.max(...v.t.split('\n').map(l => textPx(l, font))) + 8;
        // συγχώνευση μόνο προς τα κάτω (ονόματα της ΦΡΟΥΡΑΣ σε 3 γραμμές) μετρά ως ένα κελί της στήλης· σε πλάτος, μετά
        const mg = top.get(ref);
        if (mg && mg.c2 > mg.c1) wide.push({ c1: mg.c1, c2: mg.c2, px }); else need.set(c, Math.max(need.get(c) || 0, px));
      }
      const grow = (c: number, px: number) => {
        const cur = ws.colWidth(c); if (cur <= 0) return;
        const w = Math.min(WIDE_MAX, Math.ceil((px / mdw + 0.2) * 10) / 10);
        if (w > cur + 0.05) ws.setColWidth(c, w);
      };
      for (const [c, px] of need) grow(c, px);
      // συγχωνευμένο σε πλάτος (π.χ. ονόματα μαγειρείων F:H): ό,τι λείπει μπαίνει στη φαρδύτερη στήλη του
      for (const m of wide) {
        let have = 0, at = m.c1;
        for (let i = m.c1; i <= m.c2; i++) { have += colPx(i); if (ws.colWidth(i) > ws.colWidth(at)) at = i; }
        if (m.px > have) grow(at, colPx(at) + m.px - have);
      }
    }
    type Item = { ref: string; t: string; num: boolean; rich: boolean; s: number; k: ReturnType<typeof info>; font: FontSpec; box: Box; own: number; r2: number; base: number; key: string; r: number; fit: Fit | null };
    const items: Item[] = [];
    const fitOf = (t: string, font: FontSpec, box: Box, own: number, min?: number) => {
      const fit = fitText(t, font, box, min, this.keepSize);
      // με αναδίπλωση το κείμενο δεν απλώνεται πια στα διπλανά κελιά: οι γραμμές μετράνε στο δικό του πλάτος
      return fit?.wrap && !box.wrap && box.w > own - 6 ? fitText(t, font, { ...box, w: own - 6 }, min, this.keepSize) : fit;
    };
    for (const ref of list) {
      const x = ws.raw(ref); if (!x || x.inner.includes('<f') || inside.has(ref)) continue;
      const rich = x.t === 'inlineStr' && x.inner.includes('<r>');
      const v = await textOf(x); if (!v) continue;
      const { t, num } = v;
      if (!t.trim()) continue;
      const k = info(x.s); if (k.rot) continue;
      const { c, r } = splitRef(ref); const m = top.get(ref) || { c1: c, r1: r, c2: c, r2: r };
      let w = 0, h = 0, hidden = false;
      for (let i = m.c1; i <= m.c2; i++) w += colPx(i);
      const own = w;
      for (let i = m.r1; i <= m.r2; i++) { if (ws.rowHidden(i)) hidden = true; h += ws.rowHeight(i); }
      if (hidden || w <= 0) continue;
      // άπλωμα σε άδεια κελιά δίπλα (μόνο κείμενο σε ένα κελί, χωρίς αναδίπλωση)
      if (!top.has(ref) && !k.wrap && !num) {
        const side = (dir: 1 | -1) => {
          let px = 0; let prev = k;
          for (let i = c + dir; i >= 1 && i <= last; i += dir) {
            const nr = colName(i) + r; if (ws.raw(nr) || top.has(nr) || inside.has(nr)) break;
            const nk = info(ws.style(nr));
            if (dir > 0 ? prev.r || nk.l : prev.l || nk.r) break;
            px += colPx(i); prev = nk;
          }
          return px;
        };
        if (k.h === 'general' || k.h === 'left') w += side(1);
        else if (k.h === 'right') w += side(-1);
        else if (k.h === 'center') w += 2 * Math.min(side(1), side(-1));
      }
      const font = fontOf(k.fontId);
      if (rich) { const sz = Number(/<sz val="([^"]*)"\/>/.exec(x.inner)?.[1]); if (sz > 0) font.sz = sz; }
      const box: Box = { w: w - 6, h, wrap: k.wrap, num };
      items.push({ ref, t, num, rich, s: x.s ?? 0, k, font, box, own, r2: m.r2, base: ws.rowHeight(m.r2), key: [c, m.c2 - m.c1, m.r2 - m.r1, x.s, rich].join(':'), r, fit: fitOf(t, font, box, own) });
    }
    // Κελιά της ίδιας στήλης με το ίδιο στυλ, το ένα κάτω από το άλλο (ονόματα μιας λίστας, θαλαμοφύλακες ανά 3 γραμμές):
    // όλα με το ίδιο μέγεθος γραμμάτων, για να στοιχίζονται: το μεγαλύτερο που χωράει σε όλα χωρίς να ψηλώσει η γραμμή.
    // Όσα δεν χωράνε ούτε στο minSize αναδιπλώνονται σε αυτό το μέγεθος και ψηλώνει μόνο η δική τους γραμμή.
    const groups = new Map<string, Item[]>();
    for (const it of items) groups.set(it.key, [...(groups.get(it.key) || []), it]);
    for (const list of groups.values()) {
      list.sort((a, b) => a.r - b.r);
      const runs: Item[][] = [];
      for (const it of list) { const run = runs[runs.length - 1]; if (run && it.r - run[run.length - 1].r <= 3) run.push(it); else runs.push([it]); }
      for (const run of runs) {
        if (run.length < 2 || run[0].num || this.keepSize) continue;
        const floor = minSize(run[0].font.sz);
        const ok = run.filter(it => !it.fit || (!it.fit.grow && it.fit.sz >= floor));
        if (!ok.length) continue;
        const g = Math.min(...ok.map(it => (it.fit ? it.fit.sz : it.font.sz)));
        for (const it of run) {
          const was = it.fit ? it.fit.sz : it.font.sz; if (was === g) continue;
          const f = fitOf(it.t, { ...it.font, sz: g }, it.box, it.own, g);
          it.fit = f || { sz: g, wrap: it.fit?.wrap ?? it.k.wrap, grow: 0 };
        }
      }
    }
    for (const it of items) {
      const fit = it.fit; if (!fit) continue;
      const sz = fit.sz !== it.font.sz ? fit.sz : null;
      if (sz != null || fit.wrap !== it.k.wrap) ws.setStyle(it.ref, this.fitStyle(it.s, it.k.fontId, it.rich ? null : sz, fit.wrap));
      if (it.rich && sz != null) ws.sizeRuns(it.ref, sz);
      const want = Math.round((it.base + fit.grow) * 100) / 100;
      if (fit.grow > 0 && want > ws.rowHeight(it.r2)) ws.setRowHeight(it.r2, want);
    }
  }

  // Κείμενο σε γραμμές με υπογραμμισμένα κομμάτια (ΗΚΑΙ: 4. ΠΟΙΝΕΣ, 5. ΑΙΤΗΣΕΙΣ). Κρατά πλαίσιο και γραμματοσειρά του κελιού:
  // κάθε κομμάτι παίρνει τη γραμματοσειρά του κελιού (αλλιώς ο Excel βάζει την προεπιλεγμένη του βιβλίου), αναδιπλώνεται,
  // και η γραμμή ψηλώνει όσο χρειάζεται (ο Excel δεν το κάνει μόνος του σε συγχωνευμένα κελιά). Άδειο = σβήνει το κελί.
  async setRich(ws: Sheet, ref: string, lines: { t: string; u?: boolean }[][]): Promise<void> {
    lines = lines.filter(l => l.some(r => r.t));
    if (!lines.length) { ws.set(ref, null); return; }
    const st = await this.loadStyles();
    const base = ws.style(ref) ?? 0;
    const xfs = this.xfList(st.xml); const src = xfs[base] || '';
    const fonts = [.../<fonts\b[^>]*>([\s\S]*?)<\/fonts>/.exec(st.xml)?.[1].matchAll(/<font\b[^>]*?(?:\/>|>[\s\S]*?<\/font>)/g) || []].map(x => x[0]);
    const font = fonts[Number(attr(src.slice(0, src.indexOf('>') + 1), 'fontId') || 0)] || '';
    const parts = new Map<string, string>();
    for (const m of font.replace(/^<font\b[^>]*>/, '').matchAll(/<(\w+)\b[^>]*?(?:\/>|>[\s\S]*?<\/\1>)/g)) parts.set(m[1], m[0]);
    if (parts.has('name')) parts.set('rFont', parts.get('name')!.replace(/^<name\b/, '<rFont'));
    const sz = Number(attr(parts.get('sz') || '', 'val') || 11);
    const rPr = (u?: boolean) => '<rPr>' + RPR_ORDER.map(k => (k === 'u' && u && !parts.has('u') ? '<u/>' : parts.get(k) || '')).join('') + '</rPr>';
    const runs = lines.flatMap((l, i) => l.filter(r => r.t).map((r, j) => ({ t: (i && !j ? '\n' : '') + r.t, u: r.u })))
      .map(r => `<r>${rPr(r.u)}<t xml:space="preserve">${esc(text(r.t))}</t></r>`).join('');
    ws.setRuns(ref, runs);
    if (!/<alignment\b[^>]*wrapText="(1|true)"/.test(src)) ws.setStyle(ref, await this.xfLike(base, st.wrapped, x => withAlign(x, { wrapText: '1' }, { vertical: 'top' })));
    // πόσες γραμμές πιάνει στο χαρτί: πλάτος της συγχώνευσης σε χαρακτήρες (≈7px το καθένα) προς το πλάτος ενός γράμματος της γραμματοσειράς
    const { c, r } = splitRef(ref); const mg = ws.mergeAt(ref) || { c1: c, r1: r, c2: c, r2: r };
    let w = 0; for (let k = mg.c1; k <= mg.c2; k++) w += ws.colWidth(k);
    const perLine = Math.max(10, Math.floor((w * 7) / (sz * (96 / 72) * 0.6)));
    const n = lines.reduce((a, l) => a + Math.max(1, Math.ceil(l.map(x => x.t).join('').length / perLine)), 0);
    let have = 0; for (let k = mg.r1; k <= mg.r2; k++) have += ws.rowHeight(k);
    const need = Math.ceil(n * sz * 1.35 * 10) / 10;
    if (need > have) ws.setRowHeight(mg.r1, Math.round((ws.rowHeight(mg.r1) + need - have) * 10) / 10);   // ποτέ δεν μικραίνει
  }

  // Οι τιμές του φύλλου ως πίνακας [γραμμή][στήλη] από 0: κείμενο, αριθμός, ημερομηνία (UTC) ή κενό. Οι τύποι δίνουν το αποτέλεσμά τους.
  // fx: εδώ μπαίνουν τα κελιά με τύπο («γραμμή:στήλη» από 0)
  // Οι σημειώσεις (σχόλια) των κελιών ενός φύλλου: 'r:c' (0-based) → κείμενο. Μόνο ανάγνωση, για υπόδειξη στην οθόνη αντιστοίχισης
  async commentsOf(name: string): Promise<Record<string, string>> {
    const e = this.names.find(x => x.name === name); const out: Record<string, string> = {}; if (!e) return out;
    const dir = e.path.slice(0, e.path.lastIndexOf('/')); const relPath = dir + '/_rels/' + e.path.slice(e.path.lastIndexOf('/') + 1) + '.rels';
    const rels = this.zip.file(relPath); if (!rels) return out;
    for (const m of (await rels.async('string')).matchAll(/<Relationship\b[^>]*>/g)) {
      if (!/\/comments$/.test(attr(m[0], 'Type') || '')) continue;
      const t = attr(m[0], 'Target') || ''; const part = t.startsWith('/') ? t.slice(1) : (dir + '/' + t).split('/').reduce((a: string[], x) => { if (x === '..') a.pop(); else if (x !== '.') a.push(x); return a; }, []).join('/');
      const f = this.zip.file(part); if (!f) continue;
      for (const c of (await f.async('string')).matchAll(/<comment\b([^>]*)>([\s\S]*?)<\/comment>/g)) {
        const ref = attr(c[1], 'ref'); if (!ref) continue; const { r, c: cc } = splitRef(ref);
        const text = texts(c[2]).replace(/\s+/g, ' ').trim(); if (text) out[(r - 1) + ':' + (cc - 1)] = text;
      }
    }
    return out;
  }
  async values(nameOrIndex: string | number, maxRows = 2000, maxCols = 40, fx?: Set<string>): Promise<XlValue[][]> {
    const ws = await this.sheet(nameOrIndex); const sst = await this.sharedStrings(); await this.loadStyles();
    const y1904 = this.date1904;
    const out: XlValue[][] = [];
    for (const x of ws.cells()) {
      if (x.r > maxRows || x.c > maxCols || !x.inner) continue;
      if (fx && x.inner.includes('<f')) fx.add((x.r - 1) + ':' + (x.c - 1));
      let v: XlValue = null;
      const raw = /<v>([\s\S]*?)<\/v>/.exec(x.inner)?.[1];
      if (x.t === 's') v = raw != null ? sst[Number(raw)] ?? null : null;
      else if (x.t === 'inlineStr') v = texts(x.inner);
      else if (x.t === 'str') v = raw != null ? unesc(raw) : null;
      else if (x.t === 'b') v = raw === '1';
      else if (x.t === 'e') v = null;
      else if (raw != null && raw !== '') {
        const n = Number(raw);
        v = Number.isFinite(n) && (await this.isDateStyle(x.s)) ? new Date(Math.round((y1904 ? EPOCH_1904 : EPOCH) + n * DAY)) : n;
      }
      if (v === '' || v == null) continue;
      (out[x.r - 1] ||= [])[x.c - 1] = v;
    }
    for (let i = 0; i < out.length; i++) out[i] ||= [];
    return out;
  }

  // Νέο κενό φύλλο στο τέλος (π.χ. «ΤΙΜΩΡΗΜΕΝΟΙ» μέσα στο Δυναμολόγιο). Οι μακροεντολές και τα άλλα φύλλα μένουν όπως ήταν.
  async addSheet(name: string): Promise<Sheet> {
    const safe = sheetSafe(name);
    if (this.hasSheet(safe)) return this.sheet(safe);
    return this.newSheet(safe, '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetData/></worksheet>');
  }
  private async newSheet(safe: string, xml: string): Promise<Sheet> {
    let n = this.names.length + 1; while (this.zip.file(`xl/worksheets/sheet_a${n}.xml`)) n++;
    const path = `xl/worksheets/sheet_a${n}.xml`;
    this.zip.file(path, xml);
    const rp = 'xl/_rels/workbook.xml.rels'; let rels = await this.zip.file(rp)!.async('string');
    const rid = 'rId' + (Math.max(0, ...[...rels.matchAll(/Id="rId(\d+)"/g)].map(m => +m[1])) + 1);
    rels = rels.replace('</Relationships>', `<Relationship Id="${rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="/${path}"/></Relationships>`);
    this.zip.file(rp, rels);
    const ct = await this.zip.file('[Content_Types].xml')!.async('string');
    this.zip.file('[Content_Types].xml', ct.replace('</Types>', `<Override PartName="/${path}" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`));
    const id = Math.max(0, ...[...this.workbookXml.matchAll(/sheetId="(\d+)"/g)].map(m => +m[1])) + 1;
    const ns = /xmlns:r=/.test(this.workbookXml.slice(0, this.workbookXml.indexOf('>', this.workbookXml.indexOf('<workbook')))) ? '' : ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
    this.workbookXml = this.workbookXml.replace('</sheets>', `<sheet name="${esc(safe)}" sheetId="${id}"${ns} r:id="${rid}"/></sheets>`);
    this.names.push({ name: safe, path });
    return this.sheet(safe);
  }
  // Το XML ενός φύλλου όπως είναι τώρα (με ό,τι γράφτηκε), χωρίς ό,τι δείχνει σε άλλα μέρη του αρχείου (σχέδια, εικόνες,
  // πίνακες, σχόλια, ρυθμίσεις εκτυπωτή): για αντίγραφο του φύλλου στο ίδιο ή σε άλλο βιβλίο
  private async bareXml(name: string): Promise<string> {
    const ws = await this.sheet(name);
    return ws.toXml().replace(/<drawing\b[^>]*\/>|<legacyDrawing\b[^>]*\/>|<legacyDrawingHF\b[^>]*\/>|<picture\b[^>]*\/>/g, '')
      .replace(/<tableParts\b[\s\S]*?<\/tableParts>|<tableParts\b[^>]*\/>|<hyperlinks>[\s\S]*?<\/hyperlinks>/g, '')
      .replace(/\sr:id="[^"]*"/g, '').replace(/\stabSelected="1"/g, '');
  }
  sheetIndex(name: string) { return this.names.findIndex(x => x.name === name); }
  // Τα ονόματα εκτύπωσης (περιοχή, γραμμές σε κάθε σελίδα) ενός φύλλου, με άλλο όνομα φύλλου μέσα τους
  private localNames(i: number, sheet: string): string[] {
    const q = (n: string) => "'" + n.replace(/'/g, "''") + "'!";
    return [...this.workbookXml.matchAll(/<definedName\b([^>]*)>([^<]*)<\/definedName>/g)]
      .filter(m => attr(m[1], 'localSheetId') === String(i) && /^_xlnm\.Print_(Area|Titles)$/.test(attr(m[1], 'name') || ''))
      .map(m => ({ name: attr(m[1], 'name')!, body: unesc(m[2]).split(',').map(x => q(sheet) + x.replace(/^.*!/, '')).join(',') }))
      .map(x => `<definedName name="${x.name}" localSheetId="__">${esc(x.body).replace(/'/g, '&apos;')}</definedName>`);
  }
  private setLocalNames(i: number, dns: string[]) {
    this.workbookXml = this.workbookXml.replace(/<definedName\b([^>]*)>[^<]*<\/definedName>/g, (m, a: string) => (attr(a, 'localSheetId') === String(i) && /^_xlnm\.Print_(Area|Titles)$/.test(attr(a, 'name') || '') ? '' : m));
    const add = dns.map(d => d.replace('localSheetId="__"', `localSheetId="${i}"`)).join('');
    if (!add) return;
    if (/<definedNames>/.test(this.workbookXml)) this.workbookXml = this.workbookXml.replace('<definedNames>', '<definedNames>' + add);
    else this.workbookXml = this.workbookXml.replace('</sheets>', '</sheets><definedNames>' + add + '</definedNames>');
  }
  // Αντίγραφο φύλλου στο ίδιο βιβλίο (ίδια στυλ και κείμενα), στο τέλος, με τις ρυθμίσεις εκτύπωσής του (Έντυπα: ένα φύλλο ανά θάλαμο)
  async cloneSheet(from: string, name: string): Promise<Sheet> {
    const safe = sheetSafe(name); if (this.hasSheet(safe)) throw new Error('Υπάρχει ήδη φύλλο ' + safe);
    const dns = this.localNames(this.sheetIndex(from), safe);
    const ws = await this.newSheet(safe, await this.bareXml(from));
    this.setLocalNames(this.sheetIndex(safe), dns);
    return ws;
  }
  // Νέο όνομα φύλλου (και στις περιοχές εκτύπωσης που το αναφέρουν)
  renameSheet(from: string, to: string): string {
    const safe = sheetSafe(to); const e = this.names.find(x => x.name === from); if (!e || from === safe) return from;
    this.workbookXml = this.workbookXml.replace(/<sheet\b[^>]*>/g, t => (attr(t, 'name')?.replace(/&amp;/g, '&') === from ? setAttr(t, 'name', esc(safe)) : t));
    // το όνομα μέσα στο definedName γράφεται 'ΟΝΟΜΑ'! ή &apos;ΟΝΟΜΑ&apos;! (το template μας έχει το πρώτο) ή χωρίς εισαγωγικά
    const a = esc(from), b = "'" + esc(safe).replace(/'/g, "''") + "'!";
    this.workbookXml = this.workbookXml.replace(/(<definedName\b[^>]*>)([^<]*)(<\/definedName>)/g, (m, x, body: string, y) => {
      const plain = body.replace(/&apos;/g, "'"), out = plain.split("'" + a.replace(/'/g, "''") + "'!").join(b).split(a + '!').join(b);
      return out === plain ? m : x + out.replace(/'/g, '&apos;') + y;
    });
    e.name = safe; const ws = this.sheets.get(e.path); if (ws) ws.name = safe;
    return safe;
  }
  // Φύλλο από άλλο βιβλίο (Έντυπα › «Φύλλο στο Δυναμολόγιο»): τα στυλ του μεταφέρονται (ίδια → ίδιο στυλ), τα κοινά κείμενα
  // γίνονται κείμενα μέσα στο κελί, και ό,τι δείχνει σε άλλα μέρη του αρχείου του (σχέδια, πίνακες) μένει πίσω. Αν υπάρχει
  // ήδη φύλλο με αυτό το όνομα, γράφεται από πάνω του στην ίδια θέση· τα άλλα φύλλα δεν αλλάζουν.
  async importSheet(src: Workbook, from: string, name: string): Promise<Sheet> {
    const safe = sheetSafe(name);
    let xml = await src.bareXml(from);
    // μορφοποίηση υπό όρους και λίστες από άλλα φύλλα δείχνουν σε πράγματα του άλλου βιβλίου
    xml = xml.replace(/<conditionalFormatting\b[\s\S]*?<\/conditionalFormatting>|<extLst>[\s\S]*?<\/extLst>/g, '')
      .replace(/<dataValidation\b[^>]*>(?:(?!<\/dataValidation>)[\s\S])*!(?:(?!<\/dataValidation>)[\s\S])*<\/dataValidation>/g, '');
    xml = xml.replace(/<dataValidations\b[^>]*count="\d+"[^>]*>\s*<\/dataValidations>/g, '');
    // κοινά κείμενα → μέσα στο κελί
    const f = src.zip.file('xl/sharedStrings.xml') || src.zip.file(/sharedStrings\.xml$/i)[0];
    const sis = f ? [...(await f.async('string')).matchAll(/<si>([\s\S]*?)<\/si>|<si\/>/g)].map(m => (m[1] || '').replace(/<rPh\b[\s\S]*?<\/rPh>|<phoneticPr\b[^>]*\/>/g, '')) : [];
    xml = xml.replace(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g, (m, a: string, inner?: string) => {
      if (attr(a, 't') !== 's' || inner == null) return m;
      const v = /<v>(\d+)<\/v>/.exec(inner); const si = v ? sis[+v[1]] ?? '' : '';
      return `<c${setAttr(a, 't', 'inlineStr')}><is>${si || '<t></t>'}</is></c>`;
    });
    // στυλ: όσα χρησιμοποιεί το φύλλο, με γραμματοσειρές, γεμίσματα, πλαίσια και μορφές αριθμών τους
    const ids = new Set<number>();
    for (const m of xml.matchAll(/<(?:c|row)\b[^>]*?\ss="(\d+)"/g)) ids.add(+m[1]);
    for (const m of xml.matchAll(/<col\b[^>]*?\sstyle="(\d+)"/g)) ids.add(+m[1]);
    const map = await this.adoptStyles(src, ids);
    const re = (n: string) => String(map.get(+n) ?? 0);
    xml = xml.replace(/<(c|row)\b[^>]*?>/g, t => t.replace(/(\ss=")(\d+)(")/, (_m, a, n, b) => a + re(n) + b))
      .replace(/<col\b[^>]*?>/g, t => t.replace(/(\sstyle=")(\d+)(")/, (_m, a, n, b) => a + re(n) + b));
    const dns = src.localNames(src.sheetIndex(from), safe);
    let ws: Sheet;
    if (this.hasSheet(safe)) {
      const e = this.names.find(x => x.name === safe)!;
      // το φύλλο ξαναγράφεται: το σχέδιο των παλιών εικόνων του φεύγει από τις σχέσεις του (οι νέες εικόνες μπαίνουν με addPicture)
      const rp = sheetRelsPath(e.path), rf = this.zip.file(rp);
      if (rf) this.zip.file(rp, (await rf.async('string')).replace(/<Relationship\b[^>]*Type="[^"]*\/drawing"[^>]*\/>/g, ''));
      this.zip.file(e.path, xml); ws = new Sheet(safe, e.path, xml); this.sheets.set(e.path, ws);
    } else ws = await this.newSheet(safe, xml);
    this.setLocalNames(this.sheetIndex(safe), dns);
    // εικόνες (επικεφαλίδα που σχεδίασες, δικές σου εικόνες του εντύπου): ξαναμπαίνουν με addPicture, που δίνει νέα ονόματα σχεδίου, εικόνας και σχέσης
    // πάνω από όσα έχει ήδη το αρχείο προορισμού (οι εικόνες των άλλων φύλλων του δεν αγγίζονται)
    for (const p of await src.picturesOf(from)) this.addPicture(ws, p);
    return ws;
  }
  // Οι απλές εικόνες ενός φύλλου (μία γωνία αγκύρωσης και μέγεθος), με τα bytes τους, για αντιγραφή σε άλλο βιβλίο
  async picturesOf(name: string): Promise<PicIn[]> {
    const ws = await this.sheet(name); const out: PicIn[] = [];
    for (const d of await parseDrawings(this.zip, ws.path, ws.toXml())) {
      if (d.kind !== 'one' || !d.from || d.cx <= 0 || d.cy <= 0) continue;
      const f = this.zip.file(d.media); if (!f) continue;
      out.push({ bytes: await f.async('nodebuffer'), ext: /\.png$/i.test(d.media) ? 'png' : 'jpg', col0: d.from.c - 1, colOff: d.from.co, row0: d.from.r - 1, rowOff: d.from.ro, w: d.cx / EMU_PX, h: d.cy / EMU_PX });
    }
    return out;
  }
  // Φύλλα που έγραψαν τα Έντυπα: σημάδι μέσα στο αρχείο (κρυφό όνομα του φύλλου), ώστε όποιο κομμάτι της εφαρμογής ψάχνει
  // φύλλα με το όνομά τους (π.χ. «ΘΑΛΑΜΟΙ» για τους νέους στρατιώτες) να μην πέφτει πάνω τους
  markReport(name: string) {
    const i = this.sheetIndex(name); if (i < 0 || this.reportSheets().has(name)) return;
    const dn = `<definedName name="${REPORT_MARK}" localSheetId="${i}" hidden="1">TRUE</definedName>`;
    if (/<definedNames>/.test(this.workbookXml)) this.workbookXml = this.workbookXml.replace('</definedNames>', dn + '</definedNames>');
    else this.workbookXml = this.workbookXml.replace('</sheets>', '</sheets><definedNames>' + dn + '</definedNames>');
  }
  // Κεφαλίδα, ημερομηνία, τίτλος και υπογραφές μένουν στο μέγεθός τους όταν η εκτύπωση μικραίνει ή μεγαλώνει τον πίνακα
  // (Michael, 22/10): κρυφό όνομα του φύλλου με τις περιοχές τους, που το διαβάζει η εκτύπωση της εφαρμογής (print.ts)
  markFixed(name: string, areas: { r1: number; c1: number; r2: number; c2: number }[]) { this.markAreas(name, FIXED_MARK, areas, false); }
  // add: οι περιοχές προστίθενται σε όσες έχει ήδη το όνομα (αλλιώς το αντικαθιστούν)
  markAreas(name: string, mark: string, areas: { r1: number; c1: number; r2: number; c2: number }[], add: boolean) {
    const i = this.sheetIndex(name); if (i < 0) return;
    let old = '';
    this.workbookXml = this.workbookXml.replace(/<definedName\b([^>]*)>([^<]*)<\/definedName>/g, (m, a: string, b: string) => { if (attr(a, 'name') === mark && attr(a, 'localSheetId') === String(i)) { old = b; return ''; } return m; });
    if (!areas.length && !(add && old)) return;
    const q = "'" + name.replace(/'/g, "''") + "'!";
    const body = [...(add && old ? [unesc(old)] : []), ...areas.map(b => q + '$' + colName(b.c1) + '$' + b.r1 + ':$' + colName(b.c2) + '$' + b.r2)].join(',');
    const dn = `<definedName name="${mark}" localSheetId="${i}" hidden="1">${esc(body).replace(/'/g, '&apos;')}</definedName>`;
    if (/<definedNames>/.test(this.workbookXml)) this.workbookXml = this.workbookXml.replace('</definedNames>', dn + '</definedNames>');
    else this.workbookXml = this.workbookXml.replace('</sheets>', '</sheets><definedNames>' + dn + '</definedNames>');
  }
  reportSheets(): Set<string> {
    const out = new Set<string>();
    for (const m of this.workbookXml.matchAll(/<definedName\b([^>]*)>/g)) if (attr(m[1], 'name') === REPORT_MARK) { const n = this.names[Number(attr(m[1], 'localSheetId'))]; if (n) out.add(n.name); }
    return out;
  }
  private async adoptStyles(src: Workbook, ids: Set<number>): Promise<Map<number, number>> {
    const out = new Map<number, number>(); if (!ids.size) return out;
    await this.loadStyles(); const sst = await src.loadStyles();
    const xfs = src.xfList(sst.xml);
    const sp = { fonts: src.part('fonts').items, fills: src.part('fills').items, borders: src.part('borders').items };
    for (const id of ids) {
      const xf = xfs[id]; if (!xf) { out.set(id, 0); continue; }
      const open = xf.slice(0, xf.indexOf('>') + 1);
      let a = open;
      const font = sp.fonts[Number(attr(open, 'fontId') || 0)], fill = sp.fills[Number(attr(open, 'fillId') || 0)], border = sp.borders[Number(attr(open, 'borderId') || 0)];
      if (font) a = setAttr(a, 'fontId', String(this.part('fonts').add(font)));
      if (fill) a = setAttr(a, 'fillId', String(this.part('fills').add(fill)));
      if (border) a = setAttr(a, 'borderId', String(this.part('borders').add(border)));
      const nf = Number(attr(open, 'numFmtId') || 0);
      if (nf >= 164 && sst.codes.has(nf)) a = setAttr(a, 'numFmtId', String(this.fmtFor(sst.codes.get(nf)!)));
      a = setAttr(a, 'xfId', '0');
      out.set(id, this.addXf(a + xf.slice(open.length)));
    }
    return out;
  }
  // Μορφή αριθμών με αυτόν τον κωδικό: η υπάρχουσα του βιβλίου, αλλιώς νέα
  private fmtFor(code: string): number {
    const st = this.styles!;
    for (const [id, c] of st.codes) if (c === code) return id;
    const id = Math.max(163, ...st.codes.keys()) + 1;
    const nf = '<numFmt numFmtId="' + id + '" formatCode="' + esc(code) + '"/>';
    const m = /<numFmts\b[^>]*?(\/>|>)/.exec(st.xml);
    if (m) {
      const n = (st.xml.match(/<numFmt\b/g) || []).length + 1;
      const open = setAttr(m[0].replace(/\/?>$/, ''), 'count', String(n)) + '>';
      st.xml = st.xml.replace(m[0], m[1] === '/>' ? open + nf + '</numFmts>' : open + nf);
    } else st.xml = st.xml.replace(/(<styleSheet\b[^>]*>)/, '$1<numFmts count="1">' + nf + '</numFmts>');
    st.codes.set(id, code); st.dirty = true;
    return id;
  }

  // Καινούργιο αρχείο με ένα φύλλο (στυλ 1 = έντονα με πλαίσιο για επικεφαλίδες, 2 = πλαίσιο, 3 = ημερομηνία με πλαίσιο)
  static async blank(sheetName: string): Promise<Workbook> {
    const z = new JSZip(); const name = esc(sheetName.replace(/[\\/?*[\]:]/g, '-').slice(0, 31));
    z.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>');
    z.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
    z.file('xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${name}" sheetId="1" r:id="rId1"/></sheets></workbook>`);
    z.file('xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
    z.file('xl/styles.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"/><right style="thin"/><top style="thin"/><bottom style="thin"/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1"/><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>');
    z.file('xl/worksheets/sheet1.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetData/></worksheet>');
    const wb = await Workbook.open(await z.generateAsync({ type: 'nodebuffer' })); wb.widen = true;
    return wb;
  }

  // Περιοχή εκτύπωσης και άλλα ονόματα του φύλλου: μετακίνηση για στήλες (Sheet.insertCols)
  shiftNamesCols(sheet: string, after: number, n: number) {
    this.workbookXml = this.workbookXml.replace(/(<definedName\b[^>]*>)([^<]*)(<\/definedName>)/g, (_m, a, body: string, c) => {
      const plain = body.replace(/&apos;/g, "'");
      if (!plain.includes(sheet + '!') && !plain.includes(sheet.replace(/'/g, "''") + "'!")) return a + body + c;
      return a + shiftColFormula(body, sheet, false, after, n).replace(/'/g, '&apos;') + c;
    });
  }
  // Περιοχή εκτύπωσης και άλλα ονόματα του φύλλου
  shiftNames(sheet: string, after: number, n: number) {
    this.workbookXml = this.workbookXml.replace(/(<definedName\b[^>]*>)([^<]*)(<\/definedName>)/g, (_m, a, body: string, c) => {
      const plain = body.replace(/&apos;/g, "'");
      if (!plain.includes(sheet + '!') && !plain.includes(sheet.replace(/'/g, "''") + "'!")) return a + body + c;
      return a + shiftFormula(body, sheet, false, after, n).replace(/'/g, '&apos;') + c;
    });
  }
  // Η περιοχή εκτύπωσης του φύλλου φτάνει τουλάχιστον ως τη γραμμή row (π.χ. όνομα κάτω από υπογραφή)· χωρίς περιοχή, τίποτα
  // Τελευταία γραμμή της περιοχής εκτύπωσης (null αν δεν έχει)
  printLastRow(sheet: string): number | null {
    const i = this.names.findIndex(x => x.name === sheet);
    const m = [...this.workbookXml.matchAll(/<definedName\b([^>]*)>([^<]*)<\/definedName>/g)].find(x => attr(x[1], 'name') === '_xlnm.Print_Area' && attr(x[1], 'localSheetId') === String(i));
    const r = m && /:\$?[A-Z]+\$?(\d+)(?:$|,)/.exec(unesc(m[2])); return r ? Number(r[1]) : null;
  }
  // Η περιοχή εκτύπωσης του φύλλου φτάνει τουλάχιστον ως τη στήλη col (από 1)
  printWidenTo(sheet: string, col: number) {
    const i = this.names.findIndex(x => x.name === sheet); if (i < 0) return;
    this.workbookXml = this.workbookXml.replace(/(<definedName\b([^>]*)>)([^<]*)(<\/definedName>)/g, (m, a: string, at: string, body: string, c: string) => {
      if (attr(at, 'name') !== '_xlnm.Print_Area' || attr(at, 'localSheetId') !== String(i)) return m;
      return a + body.replace(/(:\$?)([A-Z]+)(?=\$?\d+(?:$|,))/, (x, p: string, cl: string) => (colNum(cl) < col ? p + colName(col) : x)) + c;
    });
  }
  // Βγάζει ένα φύλλο από το βιβλίο (και τα ονόματα εκτύπωσης που είχε)· false αν είναι το μοναδικό ή δεν υπάρχει
  async dropSheet(name: string): Promise<boolean> {
    const i = this.names.findIndex(x => x.name === name); if (i < 0 || this.names.length < 2) return false;
    const e = this.names[i];
    const tag = [...this.workbookXml.matchAll(/<sheet\b[^>]*>/g)].find(m => attr(m[0], 'name')?.replace(/&amp;/g, '&') === name)?.[0]; if (!tag) return false;
    const rid = attr(tag, 'r:id');
    this.workbookXml = this.workbookXml.replace(tag, '');
    // τα τοπικά ονόματα των φύλλων μετά από αυτό ανεβαίνουν μία θέση· του φύλλου που φεύγει σβήνονται
    this.workbookXml = this.workbookXml.replace(/<definedName\b([^>]*)>[^<]*<\/definedName>/g, (m, a: string) => {
      const l = attr(a, 'localSheetId'); if (l == null) return m;
      if (Number(l) === i) return '';
      return Number(l) > i ? m.replace(`localSheetId="${l}"`, `localSheetId="${Number(l) - 1}"`) : m;
    });
    this.workbookXml = this.workbookXml.replace(/<workbookView\b[^>]*>/, v => setAttr(setAttr(v, 'activeTab', '0'), 'firstSheet', '0'));
    const rp = 'xl/_rels/workbook.xml.rels'; const rels = await this.zip.file(rp)!.async('string');
    this.zip.file(rp, rid ? rels.replace(new RegExp('<Relationship\\b[^>]*\\bId="' + rid + '"[^>]*/>'), '') : rels);
    const ct = await this.zip.file('[Content_Types].xml')!.async('string');
    this.zip.file('[Content_Types].xml', ct.replace(new RegExp('<Override\\b[^>]*PartName="/' + e.path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"[^>]*/>'), ''));
    // ό,τι δείχνει το φύλλο (πίνακες, σχόλια, σχέδια) φεύγει μαζί του
    const sr = this.zip.file(e.path.replace(/([^/]+)$/, '_rels/$1.rels'));
    let ct2 = (await this.zip.file('[Content_Types].xml')!.async('string'));
    if (sr) for (const m of (await sr.async('string')).matchAll(/<Relationship\b[^>]*>/g)) {
      const target = attr(m[0], 'Target') || ''; if (!/\/(table|comments|vmlDrawing|drawing)$/.test(attr(m[0], 'Type') || '')) continue;
      const part = (target.startsWith('/') ? target.slice(1) : e.path.replace(/[^/]+$/, '') + target).split('/').reduce((a: string[], x) => (x === '..' ? a.slice(0, -1) : x === '.' ? a : [...a, x]), []).join('/');
      this.zip.remove(part); this.zip.remove(part.replace(/([^/]+)$/, '_rels/$1.rels'));
      ct2 = ct2.replace(new RegExp('<Override\\b[^>]*PartName="/' + part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"[^>]*/>'), '');
    }
    this.zip.file('[Content_Types].xml', ct2);
    this.zip.remove(e.path); this.zip.remove(e.path.replace(/([^/]+)$/, '_rels/$1.rels'));
    this.sheets.delete(e.path); this.names.splice(i, 1);
    return true;
  }
  // Η περιοχή εκτύπωσης του φύλλου αρχίζει από τη γραμμή row (όταν μπήκαν γραμμές πάνω από την πρώτη της)
  printFromRow(sheet: string, row: number) {
    const i = this.names.findIndex(x => x.name === sheet); if (i < 0) return;
    this.workbookXml = this.workbookXml.replace(/(<definedName\b([^>]*)>)([^<]*)(<\/definedName>)/g, (m, a: string, at: string, body: string, c: string) => {
      if (attr(at, 'name') !== '_xlnm.Print_Area' || attr(at, 'localSheetId') !== String(i)) return m;
      return a + body.replace(/(!\$?[A-Z]+\$?)(\d+)(?=:)/, (x, p: string, n: string) => (Number(n) > row ? p + row : x)) + c;
    });
  }
  printDownTo(sheet: string, row: number) {
    const i = this.names.findIndex(x => x.name === sheet); if (i < 0) return;
    this.workbookXml = this.workbookXml.replace(/(<definedName\b([^>]*)>)([^<]*)(<\/definedName>)/g, (m, a: string, at: string, body: string, c: string) => {
      if (attr(at, 'name') !== '_xlnm.Print_Area' || attr(at, 'localSheetId') !== String(i)) return m;
      return a + body.replace(/(:\$?[A-Z]+\$?)(\d+)(?=$|,)/, (x, p: string, n: string) => (Number(n) < row ? p + row : x)) + c;
    });
  }
  // Πίνακες του Excel (ListObject) στο φύλλο
  private tableEdits: { path: string; after: number; n: number }[] = [];
  // Οι πίνακες του Excel του φύλλου δεν φτάνουν πιο κάτω από τη γραμμή last (π.χ. «Όλη η δύναμη»: ο πίνακας του template είναι
  // μόνο ο πρώτος, οι άλλοι έχουν συγχωνευμένους τίτλους που ο Excel δεν δέχεται μέσα σε πίνακα)
  private tableLimits: { path: string; last: number }[] = [];
  limitTables(sheet: Sheet, last: number) { this.tableLimits.push({ path: sheet.path, last }); }
  shiftTables(sheet: Sheet, after: number, n: number) { this.tableEdits.push({ path: sheet.path, after, n }); }

  // Α: τα φύλλα που παίρνουν εικόνες και δεν έχουν σχέδιο παίρνουν <drawing r:id> (πριν γραφεί το XML τους)
  private async planPictures() {
    for (const x of this.pics) {
      const had = x.sheet.drawingRid(); if (had) { x.rid = had; continue; }
      const mate = this.pics.find(y => y.sheet === x.sheet && y.rid); if (mate) { x.rid = mate.rid; continue; }
      const rel = await this.zip.file(sheetRelsPath(x.sheet.path))?.async('string') || '';
      const used = [...rel.matchAll(/\sId="rId(\d+)"/g)].map(m => +m[1]);
      x.rid = 'rId' + (Math.max(0, ...used) + 1); x.sheet.addDrawing(x.rid);
    }
  }
  // Β: σχέσεις, σχέδιο, αρχεία εικόνων και τύποι περιεχομένου (μετά τις μετακινήσεις γραμμών των υπαρχόντων σχεδίων)
  private async writePictures() {
    if (!this.pics.length) return;
    const NS = 'http://schemas.openxmlformats.org/package/2006/relationships';
    const bySheet = new Map<Sheet, typeof this.pics>(); for (const x of this.pics) bySheet.set(x.sheet, [...(bySheet.get(x.sheet) || []), x]);
    const media = new Map<string, string>();   // sha1 → διαδρομή (ίδια εικόνα, ένα αρχείο)
    const freeNum = (re: RegExp) => { let n = 1; this.zip.forEach(p => { const m = re.exec(p); if (m) n = Math.max(n, +m[1] + 1); }); return n; };
    let ct = await this.zip.file('[Content_Types].xml')!.async('string'); const types: string[] = [];
    for (const [sheet, list] of bySheet) {
      const relP = sheetRelsPath(sheet.path); let rel = await this.zip.file(relP)?.async('string') || `<Relationships xmlns="${NS}"></Relationships>`;
      const rid = list[0].rid!; let dpath: string;
      const have = new RegExp(`<Relationship\\b[^>]*\\sId="${rid}"[^>]*>`).exec(rel)?.[0];
      if (have) dpath = resolveTarget(sheet.path, attr(have, 'Target') || '');
      else {
        dpath = 'xl/drawings/drawing' + freeNum(/^xl\/drawings\/drawing(\d+)\.xml$/) + '.xml';
        rel = rel.replace('</Relationships>', `<Relationship Id="${rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/${dpath.split('/').pop()}"/></Relationships>`);
        this.zip.file(relP, rel); types.push(`<Override PartName="/${dpath}" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`);
      }
      let dx = await this.zip.file(dpath)?.async('string')
        || `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"></xdr:wsDr>`;
      const drP = sheetRelsPath(dpath); let dr = await this.zip.file(drP)?.async('string') || `<Relationships xmlns="${NS}"></Relationships>`;
      let rn = Math.max(0, ...[...dr.matchAll(/\sId="rId(\d+)"/g)].map(m => +m[1])); let idn = Math.max(1, ...[...dx.matchAll(/<(?:\w+:)?cNvPr\b[^>]*\sid="(\d+)"/g)].map(m => +m[1]));
      let anchors = '';
      for (const { p } of list) {
        const sha = crypto.createHash('sha1').update(p.bytes).digest('hex'); let mp = media.get(sha);
        if (!mp) { mp = 'xl/media/image' + freeNum(/^xl\/media\/image(\d+)\.\w+$/) + '.' + (p.ext === 'png' ? 'png' : 'jpeg'); this.zip.file(mp, p.bytes); media.set(sha, mp); }
        const id = 'rId' + ++rn; dr = dr.replace('</Relationships>', `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/${mp.split('/').pop()}"/></Relationships>`);
        const ext = p.ext === 'png' ? 'png' : 'jpeg'; if (!ct.includes(`Extension="${ext}"`) && !types.some(t => t.includes(`Extension="${ext}"`))) types.push(`<Default Extension="${ext}" ContentType="image/${ext}"/>`);
        const cx = Math.round(p.w * EMU_PX), cy = Math.round(p.h * EMU_PX);
        anchors += `<xdr:oneCellAnchor xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">`
          + `<xdr:from><xdr:col>${p.col0}</xdr:col><xdr:colOff>${Math.round(p.colOff)}</xdr:colOff><xdr:row>${p.row0}</xdr:row><xdr:rowOff>${Math.round(p.rowOff)}</xdr:rowOff></xdr:from><xdr:ext cx="${cx}" cy="${cy}"/>`
          + `<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${++idn}" name="${(p.name || 'Εικόνα ' + idn).replace(/[<>&"]/g, '')}"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr>`
          + `<xdr:blipFill><a:blip r:embed="${id}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`;
      }
      dx = dx.replace(/<\/(?:\w+:)?wsDr>\s*$/, anchors + '$&');
      this.zip.file(dpath, dx); this.zip.file(drP, dr);
    }
    if (types.length) ct = ct.replace('</Types>', types.join('') + '</Types>');
    this.zip.file('[Content_Types].xml', ct);
    this.pics = [];
  }
  // dropCached: σβήνει τις αποθηκευμένες τιμές (<v>) των τύπων σε όλα τα φύλλα. Για έντυπα άλλων μονάδων όπου οι τύποι μετρούν
  // ό,τι γράψαμε (π.χ. COUNTIF στο Παρουσιολόγιο): αλλιώς το LibreOffice (και κάθε πρόγραμμα που δεν ξαναϋπολογίζει) δείχνει τα παλιά νούμερα
  private async lowerOrdText(): Promise<void> {
    const parts = this.zip.file(/^xl\/(worksheets\/[^/]+|sharedStrings|drawings\/[^/]+)\.xml$/i);
    const texts = new Map<string, string>();
    for (const f of parts) { texts.set(f.name, await f.async('string')); }
    for (const x of texts.values()) for (const m of x.matchAll(/<f\b[^>]*>([^<]*)<\/f>/g)) if (/\b(EXACT|FIND|SUBSTITUTE|REPLACE)\s*\(/i.test(unesc(m[1]))) return;
    const fix = (t: string, quoted = false): string => {
      const u = unesc(t); if (quoted && !u.startsWith('"')) return t;
      const l = lowerOrd(u); return l === u ? t : esc(l);
    };
    for (const [name, x] of texts) {
      const y = x.replace(/(<(?:a:)?t(?:\s[^>]*)?>)([^<]*)(<\/(?:a:)?t>)/g, (_m, a: string, t: string, z: string) => a + fix(t) + z)
        .replace(/(<formula1>)([^<]*)(<\/formula1>)/g, (_m, a: string, t: string, z: string) => a + fix(t, true) + z);
      if (y !== x) this.zip.file(name, y);
    }
  }
  // lowerOrd (Michael, 3/12): ο τακτικός αριθμός που ήρθε από το έντυπο («2Η ΕΠΧΙΑ») γράφεται «2η ΕΠΧΙΑ», όπως ό,τι γράφει η εφαρμογή.
  // Μόνο για αντίγραφα εξόδου (ΗΚΑΙ, ΦΡΟΥΡΑ, Εξοδούχοι, Έντυπα), ΠΟΤΕ για αρχεία του χρήστη που γράφονται στη θέση τους.
  // Αλλάζει κελιά κειμένου, λίστες επιλογής και κείμενα σχεδίων· οι τύποι μένουν όπως είναι. Το Excel δεν ξεχωρίζει κεφαλαία-μικρά στο «=», στο
  // VLOOKUP, στο MATCH και στο COUNTIF· όπου υπάρχει EXACT/FIND/SUBSTITUTE/REPLACE σε τύπο δεν αλλάζει τίποτα.
  async save(o: { dropCached?: boolean; lowerOrd?: boolean } = {}): Promise<Buffer> {
    // φύλλα που δεν άνοιξαν αλλά έχουν τύπους προς φύλλο όπου μπήκαν γραμμές
    if (this.moved.length) for (const e of this.names) {
      if (this.sheets.has(e.path)) continue;
      const xml = await this.zip.file(e.path)?.async('string'); if (!xml || !xml.includes('<f')) continue;
      const plain = unesc(xml);
      if (this.moved.some(x => plain.includes(x.sheet + '!') || plain.includes(x.sheet.replace(/'/g, "''") + "'!"))) await this.sheet(e.name);
    }
    for (const s of this.sheets.values()) if (s.wrote.size) { await this.fitSheet(s, s.wrote); s.wrote.clear(); }
    await this.planPictures();
    for (const [path, s] of this.sheets) this.zip.file(path, s.toXml());
    if (this.styles?.dirty) this.zip.file('xl/styles.xml', this.styles.xml);
    // πίνακες: όσοι περιέχουν τη γραμμή μεγαλώνουν, όσοι είναι πιο κάτω κατεβαίνουν ολόκληροι
    for (const ed of this.tableEdits) {
      const relPath = ed.path.replace(/([^/]+)$/, '_rels/$1.rels');
      const rel = this.zip.file(relPath); if (!rel) continue;
      const relXml = await rel.async('string');
      // σχόλια (και το πλαίσιό τους στο VML) και εικόνες/σχέδια κάτω από τις νέες γραμμές κατεβαίνουν μαζί τους
      // (στο VML και στα σχέδια οι γραμμές μετράνε από 0)
      const down = (r0: number) => (r0 >= ed.after ? r0 + ed.n : r0);
      for (const m of relXml.matchAll(/<Relationship\b[^>]*>/g)) {
        const target = attr(m[0], 'Target') || ''; const type = attr(m[0], 'Type') || '';
        const p = target.startsWith('/') ? target.slice(1) : ed.path.replace(/[^/]+$/, '') + target;
        const part = p.split('/').reduce((a: string[], x) => (x === '..' ? a.slice(0, -1) : x === '.' ? a : [...a, x]), []).join('/');
        const f = this.zip.file(part); if (!f) continue;
        if (/\/comments$/.test(type)) this.zip.file(part, (await f.async('string')).replace(/(<comment\b[^>]*\sref=")([^"]+)"/g, (_x, a: string, r: string) => a + shiftRef(r, ed.after, ed.n) + '"'));
        else if (/\/vmlDrawing$/.test(type)) this.zip.file(part, (await f.async('string'))
          .replace(/(<x:Row>)(\d+)(<\/x:Row>)/g, (_x, a: string, r: string, b: string) => a + down(+r) + b)
          .replace(/(<x:Anchor>)([^<]*)(<\/x:Anchor>)/g, (_x, a: string, l: string, b: string) => a + l.split(',').map((v, i) => (i === 2 || i === 6 ? ' '.repeat(i ? 1 : 0) + down(+v) : v)).join(',') + b));
        else if (/\/drawing$/.test(type)) this.zip.file(part, (await f.async('string')).replace(/(<xdr:row>)(\d+)(<\/xdr:row>)/g, (_x, a: string, r: string, b: string) => a + down(+r) + b));
      }
      for (const m of relXml.matchAll(/Target="(?:\.\.\/|\/xl\/)tables\/([^"]+)"/g)) {
        const tp = 'xl/tables/' + m[1]; const f = this.zip.file(tp); if (!f) continue;
        const x = (await f.async('string')).replace(/\sref="([^"]+)"/g, (_m2, r: string) => {
          const [a, b] = r.split(':'); if (!b) return _m2;
          const ra = splitRef(a).r, rb = splitRef(b).r;
          return ` ref="${a.replace(/\d+$/, String(ra > ed.after ? ra + ed.n : ra))}:${b.replace(/\d+$/, String(rb >= ed.after ? rb + ed.n : rb))}"`;
        }).replace(/<sortState[\s\S]*?<\/sortState>/, '');
        this.zip.file(tp, x);
      }
    }
    await this.writePictures();
    for (const lim of this.tableLimits) {
      const rel = this.zip.file(lim.path.replace(/([^/]+)$/, '_rels/$1.rels')); if (!rel) continue;
      for (const m of (await rel.async('string')).matchAll(/Target="(?:\.\.\/|\/xl\/)tables\/([^"]+)"/g)) {
        const tp = 'xl/tables/' + m[1]; const f = this.zip.file(tp); if (!f) continue;
        this.zip.file(tp, (await f.async('string')).replace(/\sref="([^"]+)"/g, (x, r: string) => { const [a, b] = r.split(':'); return b ? ` ref="${a}:${b.replace(/\d+$/, v => String(Math.max(splitRef(a).r, Math.min(+v, lim.last))))}"` : x; }));
      }
    }
    // Ο Excel ξαναϋπολογίζει όλους τους τύπους στο άνοιγμα· το calcChain θα ήταν πλέον λάθος
    if (this.zip.file('xl/calcChain.xml')) {
      this.zip.remove('xl/calcChain.xml');
      const ct = await this.zip.file('[Content_Types].xml')!.async('string');
      this.zip.file('[Content_Types].xml', ct.replace(/<Override[^>]*calcChain[^>]*\/>/, ''));
      const rp = 'xl/_rels/workbook.xml.rels'; const rels = await this.zip.file(rp)!.async('string');
      this.zip.file(rp, rels.replace(/<Relationship[^>]*calcChain[^>]*\/>/, ''));
    }
    if (o.dropCached) for (const e of this.names) {
      const f = this.zip.file(e.path); if (!f) continue;
      const x = await f.async('string'); if (!x.includes('<f')) continue;
      const y = x.replace(/(<f\b[^>]*\/>|<\/f>)\s*<v>[^<]*<\/v>/g, '$1'); if (y !== x) this.zip.file(e.path, y);
    }
    if (o.lowerOrd) await this.lowerOrdText();
    let wbx = this.workbookXml;
    if (/<calcPr\b/.test(wbx)) wbx = wbx.replace(/<calcPr\b([^>]*?)\/?>/, (_m, a: string) => `<calcPr${setAttr(a, 'fullCalcOnLoad', '1')}/>`);
    else wbx = wbx.replace('</workbook>', '<calcPr fullCalcOnLoad="1"/></workbook>');
    this.zip.file('xl/workbook.xml', wbx);
    // σταθερή ώρα στα μέρη του zip: το ίδιο βιβλίο βγαίνει ίδιο byte προς byte όποτε κι αν αποθηκευτεί
    // (αλλιώς η ώρα της αποθήκευσης μπαίνει στο αρχείο και δύο ίδια έντυπα διαφέρουν)
    this.zip.forEach((_p, f) => { f.date = ZIP_DATE; });
    return this.zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  }
}

// Αρχείο που έφτιαξε το ExcelJS: κάθε κελί με τιμή να φαίνεται ολόκληρο (fitSheet)
export async function fitBook(buf: Buffer | Uint8Array): Promise<Buffer> {
  const wb = await Workbook.open(buf); wb.widen = true;
  for (const n of wb.sheetNames()) (await wb.sheet(n)).markAll();
  return wb.save();
}


// Οι εικόνες ενός φύλλου που περνά από άλλο αρχείο (ΠΣΚ: ένα αρχείο ανά μέρα): το σχέδιο και τα media του αντιγράφονται στο base με νέα ονόματα,
// και το φύλλο παίρνει δικό του rels με <drawing r:id="rId1">. Επιστρέφει το XML του φύλλου χωρίς άλλες αναφορές (εκτυπωτής, σχόλια).
async function carryOver(z: JSZip, src: string, base: JSZip, path: string, tag: string, ct: string): Promise<{ xml: string; ct: string }> {
  let x = await z.file(src)!.async('string');
  const strip = (s: string) => s.replace(/<legacyDrawing\b[^>]*\/>/g, '').replace(/<drawing\b[^>]*\/>/g, d => d.replace(/\sr:id="[^"]*"/, ' r:id="rIdPic"')).replace(/\s(?!r:id="rIdPic")r:id="[^"]*"/g, '').replace(/\stabSelected="1"/g, '');
  const rp = sheetRelsPath(src); const rf = z.file(rp); const rid = /<drawing\b[^>]*\sr:id="([^"]+)"/.exec(x)?.[1];
  if (!rf || !rid) return { xml: strip(x).replace(/<drawing\b[^>]*\/>/g, ''), ct };
  const rel = [...(await rf.async('string')).matchAll(/<Relationship\b[^>]*>/g)].map(m => m[0]).find(r => attr(r, 'Id') === rid);
  const dsrc = rel && attr(rel, 'Target') ? resolveTarget(src, attr(rel, 'Target')!) : null; const df = dsrc && z.file(dsrc);
  if (!df || !dsrc) return { xml: strip(x).replace(/<drawing\b[^>]*\/>/g, ''), ct };
  const dpath = `xl/drawings/drawing_${tag}.xml`; base.file(dpath, await df.async('string'));
  const drp = sheetRelsPath(dsrc); const drf = z.file(drp);
  if (drf) {
    let dr = await drf.async('string'); let n = 0;
    for (const m of [...dr.matchAll(/<Relationship\b[^>]*>/g)].map(q => q[0])) {
      const tg = attr(m, 'Target'); if (!tg || attr(m, 'TargetMode') === 'External') continue;
      const ms = resolveTarget(dsrc, tg); const mf = z.file(ms); if (!mf) continue;
      const np = `xl/media/${tag}_${n++}${ms.includes('.') ? ms.slice(ms.lastIndexOf('.')) : ''}`; base.file(np, await mf.async('nodebuffer'));
      dr = dr.replace(m, setAttr(m, 'Target', '../media/' + np.split('/').pop()));
      const ext = np.slice(np.lastIndexOf('.') + 1).toLowerCase();
      if (!new RegExp('<Default\\b[^>]*Extension="' + ext + '"', 'i').test(ct)) ct = ct.replace(/(<Types\b[^>]*>)/, `$1<Default Extension="${ext}" ContentType="${ext === 'png' ? 'image/png' : ext === 'gif' ? 'image/gif' : 'image/jpeg'}"/>`);
    }
    base.file(`xl/drawings/_rels/drawing_${tag}.xml.rels`, dr);
  }
  ct = ct.replace('</Types>', `<Override PartName="/${dpath}" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/></Types>`);
  base.file(sheetRelsPath(path), `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdPic" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing_${tag}.xml"/></Relationships>`);
  return { xml: strip(x), ct };
}

// Ένα αρχείο με πολλά φύλλα από ήδη συμπληρωμένα αρχεία του ίδιου template (π.χ. ΦΡΟΥΡΑ ΠΣΚ: ένα φύλλο ανά ημέρα).
// Παίρνει το πρώτο φύλλο κάθε αρχείου· στυλ και κοινές συμβολοσειρές είναι ίδια, αφού βγήκαν από το ίδιο template.
// pick: όνομα του φύλλου που κρατιέται (όταν το έντυπο δεν είναι το πρώτο φύλλο του template)
export async function mergeFirstSheets(bufs: Buffer[], names: string[], pick?: string): Promise<Buffer> {
  const sheetTag = (x: string) => [...x.matchAll(/<sheet\b[^>]*>/g)].map(m => m[0]).find(t => pick && attr(t, 'name')!.replace(/&amp;/g, '&') === pick) || /<sheet\b[^>]*>/.exec(x)![0];
  const xmlName = (n: string) => esc(n.replace(/[\\/?*[\]:]/g, '-').slice(0, 31));
  const base = await JSZip.loadAsync(bufs[0]);
  let wbx = await base.file('xl/workbook.xml')!.async('string');
  let rels = await base.file('xl/_rels/workbook.xml.rels')!.async('string');
  let ct = await base.file('[Content_Types].xml')!.async('string');
  const firstSheet = sheetTag(wbx);
  const oldName = attr(firstSheet, 'name')!;
  const printArea = (x: string) => /<definedName\b[^>]*name="_xlnm\.Print_Area"[^>]*>([^<]*)<\/definedName>/.exec(x)?.[1] || null;
  const areaFor = (body: string | null, name: string) => (body ? body.replace(/^.*!/, "'" + xmlName(name).replace(/'/g, "''") + "'!") : null);
  // πρώτο φύλλο: νέο όνομα και περιοχή εκτύπωσης
  wbx = wbx.replace(firstSheet, setAttr(firstSheet, 'name', xmlName(names[0])));
  const areas: (string | null)[] = [areaFor(printArea(wbx), names[0])];
  let maxId = Math.max(...[...wbx.matchAll(/sheetId="(\d+)"/g)].map(m => +m[1]));
  let maxRid = Math.max(...[...rels.matchAll(/Id="rId(\d+)"/g)].map(m => +m[1]));
  const newSheets: string[] = [];
  for (let i = 1; i < bufs.length; i++) {
    const z = await JSZip.loadAsync(bufs[i]);
    const zw = await z.file('xl/workbook.xml')!.async('string');
    const zr = await z.file('xl/_rels/workbook.xml.rels')!.async('string');
    const rid = attr(sheetTag(zw), 'r:id')!;
    const target = attr([...zr.matchAll(/<Relationship\b[^>]*>/g)].map(m => m[0]).find(r => attr(r, 'Id') === rid)!, 'Target')!;
    const src = target.startsWith('/') ? target.slice(1) : 'xl/' + target;
    // αντίγραφο φύλλου χωρίς δικές του σχέσεις (εκτυπωτής, σχέδια): αλλιώς θα έμεναν αναφορές που δεν υπάρχουν
    const path = `xl/worksheets/sheet_m${i + 1}.xml`;
    const c1 = await carryOver(z, src, base, path, 'm' + (i + 1), ct); ct = c1.ct;
    base.file(path, c1.xml);
    maxId++; maxRid++;
    newSheets.push(`<sheet xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" name="${xmlName(names[i])}" sheetId="${maxId}" state="visible" r:id="rId${maxRid}"/>`);
    rels = rels.replace('</Relationships>', `<Relationship Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="/${path}" Id="rId${maxRid}"/></Relationships>`);
    ct = ct.replace('</Types>', `<Override PartName="/${path}" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`);
    areas.push(areaFor(printArea(zw), names[i]));
  }
  wbx = wbx.replace('</sheets>', newSheets.join('') + '</sheets>');
  // περιοχές εκτύπωσης όλων των φύλλων
  const dn = areas.map((a, i) => (a ? `<definedName name="_xlnm.Print_Area" localSheetId="${i}">${a}</definedName>` : '')).join('');
  wbx = wbx.replace(/<definedName\b[^>]*name="_xlnm\.Print_Area"[^>]*>[^<]*<\/definedName>/g, '');
  if (/<definedNames>/.test(wbx)) wbx = wbx.replace('<definedNames>', '<definedNames>' + dn);
  else if (dn) wbx = wbx.replace('</sheets>', '</sheets><definedNames>' + dn + '</definedNames>');
  wbx = wbx.replace(/<definedNames><\/definedNames>/, '');
  // άλλα ονόματα που έδειχναν στο παλιό όνομα του πρώτου φύλλου
  const on = oldName.replace(/&amp;/g, '&'); const nn = "'" + xmlName(names[0]).replace(/'/g, "''") + "'!";
  wbx = wbx.replace(/(<definedName\b[^>]*>)([^<]*)(<\/definedName>)/g, (_m, a, b: string, c) => a + b.split("'" + on + "'!").join(nn).split(on + '!').join(nn) + c);
  base.file('xl/workbook.xml', wbx); base.file('xl/_rels/workbook.xml.rels', rels); base.file('[Content_Types].xml', ct);
  return base.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}

// Το ίδιο με το mergeFirstSheets, αλλά με πολλά φύλλα από κάθε αρχείο (Εξοδούχοι «Όλη η δύναμη» στο ΠΣΚ: δύο φύλλα ανά μέρα).
// picks[i]: τα φύλλα του αρχείου i που κρατιούνται, names[i]: τα νέα ονόματά τους (με την ίδια σειρά). Από το πρώτο αρχείο
// φεύγουν τα φύλλα που δεν κρατιούνται· τα φύλλα μπαίνουν με τη σειρά των αρχείων και μετά των picks.
export async function mergeSheets(bufs: Buffer[], picks: string[][], names: string[][]): Promise<Buffer> {
  const xmlName = (n: string) => esc(n.replace(/[\\/?*[\]:]/g, '-').slice(0, 31));
  const plain = (t: string) => attr(t, 'name')!.replace(/&amp;/g, '&');
  // πρώτο αρχείο: μόνο τα φύλλα που κρατιούνται
  const first = await Workbook.open(bufs[0]);
  let dropped = false;
  for (const n of first.sheetNames()) if (!picks[0].includes(n)) { await first.dropSheet(n); dropped = true; }
  const base = await JSZip.loadAsync(dropped ? await first.save() : bufs[0]);
  let wbx = await base.file('xl/workbook.xml')!.async('string');
  let rels = await base.file('xl/_rels/workbook.xml.rels')!.async('string');
  let ct = await base.file('[Content_Types].xml')!.async('string');
  const tagsOf = (x: string) => [...x.matchAll(/<sheet\b[^>]*>/g)].map(m => m[0]);
  const printArea = (x: string, idx: number) => [...x.matchAll(/<definedName\b([^>]*)>([^<]*)<\/definedName>/g)].find(m => attr(m[1], 'name') === '_xlnm.Print_Area' && attr(m[1], 'localSheetId') === String(idx))?.[2] || null;
  const areaFor = (body: string | null, name: string) => (body ? body.replace(/^.*!/, "'" + xmlName(name).replace(/'/g, "''") + "'!") : null);
  // πρώτο αρχείο: νέα ονόματα και περιοχές εκτύπωσης
  const areas: (string | null)[] = []; const oldNames: [string, string][] = [];
  const baseTags = tagsOf(wbx);
  baseTags.forEach((t, idx) => {
    const j = picks[0].indexOf(plain(t)); const nn = j >= 0 ? names[0][j] : plain(t);
    areas.push(areaFor(printArea(wbx, idx), nn)); oldNames.push([plain(t), nn]);
  });
  for (const t of baseTags) { const j = picks[0].indexOf(plain(t)); if (j >= 0) wbx = wbx.replace(t, setAttr(t, 'name', xmlName(names[0][j]))); }
  let maxId = Math.max(...[...wbx.matchAll(/sheetId="(\d+)"/g)].map(m => +m[1]));
  let maxRid = Math.max(...[...rels.matchAll(/Id="rId(\d+)"/g)].map(m => +m[1]));
  const newSheets: string[] = [];
  for (let i = 1; i < bufs.length; i++) {
    const z = await JSZip.loadAsync(bufs[i]);
    const zw = await z.file('xl/workbook.xml')!.async('string');
    const zr = await z.file('xl/_rels/workbook.xml.rels')!.async('string');
    const tags = tagsOf(zw);
    for (let j = 0; j < picks[i].length; j++) {
      const idx = tags.findIndex(t => plain(t) === picks[i][j]); if (idx < 0) throw new Error('Λείπει το φύλλο ' + picks[i][j]);
      const rid = attr(tags[idx], 'r:id')!;
      const target = attr([...zr.matchAll(/<Relationship\b[^>]*>/g)].map(m => m[0]).find(r => attr(r, 'Id') === rid)!, 'Target')!;
      const src = target.startsWith('/') ? target.slice(1) : 'xl/' + target;
      const path = `xl/worksheets/sheet_m${i + 1}_${j + 1}.xml`;
      const c2 = await carryOver(z, src, base, path, `m${i + 1}_${j + 1}`, ct); ct = c2.ct;
      base.file(path, c2.xml);
      maxId++; maxRid++;
      newSheets.push(`<sheet xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" name="${xmlName(names[i][j])}" sheetId="${maxId}" state="visible" r:id="rId${maxRid}"/>`);
      rels = rels.replace('</Relationships>', `<Relationship Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="/${path}" Id="rId${maxRid}"/></Relationships>`);
      ct = ct.replace('</Types>', `<Override PartName="/${path}" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`);
      areas.push(areaFor(printArea(zw, idx), names[i][j]));
    }
  }
  wbx = wbx.replace('</sheets>', newSheets.join('') + '</sheets>');
  // περιοχές εκτύπωσης όλων των φύλλων
  const dn = areas.map((a, i) => (a ? `<definedName name="_xlnm.Print_Area" localSheetId="${i}">${a}</definedName>` : '')).join('');
  wbx = wbx.replace(/<definedName\b[^>]*name="_xlnm\.Print_Area"[^>]*>[^<]*<\/definedName>/g, '');
  if (/<definedNames>/.test(wbx)) wbx = wbx.replace('<definedNames>', '<definedNames>' + dn);
  else if (dn) wbx = wbx.replace('</sheets>', '</sheets><definedNames>' + dn + '</definedNames>');
  wbx = wbx.replace(/<definedNames><\/definedNames>/, '');
  // άλλα ονόματα που έδειχναν στα παλιά ονόματα των φύλλων του πρώτου αρχείου
  for (const [o, n] of oldNames) {
    if (o === n) continue; const nn = "'" + xmlName(n).replace(/'/g, "''") + "'!";
    wbx = wbx.replace(/(<definedName\b[^>]*>)([^<]*)(<\/definedName>)/g, (_m, a, b: string, c) => a + b.split("'" + o + "'!").join(nn).split(o + '!').join(nn) + c);
  }
  base.file('xl/workbook.xml', wbx); base.file('xl/_rels/workbook.xml.rels', rels); base.file('[Content_Types].xml', ct);
  return base.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}
